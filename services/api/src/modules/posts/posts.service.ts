import { randomBytes } from "node:crypto";

import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { z } from "zod";

import { API_ENV } from "../../core/core.module";
import { decryptContact, encryptContact, hmacSha256Hex, safeEqualHex } from "../../core/crypto.util";
import type { ApiEnv } from "../../core/env";
import { PrismaService } from "../../core/prisma.service";
import { RedisService } from "../../core/redis.service";

export const createPostSchema = z
  .object({
    type: z.enum(["LOST", "FOUND"]),
    title: z.string().trim().min(4, "El título es muy corto").max(120),
    description: z.string().trim().min(4, "La descripción es muy corto").max(2000),
    locationLabel: z.string().trim().min(3, "La ubicación es muy corto").max(200),
    locationKind: z.enum(["POINT", "AREA", "ROUTE"]).default("POINT"),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    radiusM: z.number().int().min(50).max(50_000).optional(),
    line: z.array(z.tuple([z.number(), z.number()])).optional(),
    routeId: z.string().max(60).optional(),
    contact: z.string().trim().min(1, "El contacto es muy corto").max(120),
    contactKind: z.enum(["WHATSAPP", "INSTAGRAM", "EMAIL"]).default("WHATSAPP"),
    photoKey: z.string().trim().max(255).optional(),
    photoContentType: z.string().trim().max(64).optional(),
    photoReceipt: z.string().max(4096).optional(),
    photoUrl: z.url().optional(),
    tags: z.array(z.string().trim().min(1).max(32)).max(8).default([]),
  })
  .superRefine((value, ctx) => {
    if (value.locationKind === "AREA" && value.radiusM === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["radiusM"],
        message: "Indicá el radio de la zona",
      });
    }
    if (value.locationKind === "ROUTE" && !value.routeId) {
      ctx.addIssue({
        code: "custom",
        path: ["routeId"],
        message: "Elegí la línea de colectivo",
      });
    }
    if (
      value.contactKind === "WHATSAPP" &&
      !/^\+?[0-9\s()-]{6,20}$/.test(value.contact)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["contact"],
        message: "Ingresá un número de WhatsApp válido",
      });
    }
  });

export type CreatePostInput = z.infer<typeof createPostSchema>;

export const listingIdParamSchema = z.uuid("Identificador de aviso inválido");

export const resolvePostSchema = z
  .object({
    reason: z.enum(["RECOVERED", "GAVE_UP", "UNKNOWN"]).default("RECOVERED"),
  })
  .optional()
  .transform((value) => value ?? { reason: "RECOVERED" as const });

export type ResolvePostInput = z.infer<typeof resolvePostSchema>;

const DETAIL_SELECT = {
  id: true,
  type: true,
  status: true,
  title: true,
  description: true,
  locationLabel: true,
  locationKind: true,
  lat: true,
  lng: true,
  radiusM: true,
  photoUrl: true,
  tags: true,
  revealCount: true,
  viewCount: true,
  shareCount: true,
  createdAt: true,
  resolvedAt: true,
  category: { select: { slug: true, label: true } },
} as const;

function serializePublicListing<
  T extends { createdAt: Date; resolvedAt: Date | null; tags: string[] },
>(row: T) {
  return {
    ...row,
    tags: row.tags.filter((tag) => !/^[0-9a-f]{8}$/i.test(tag)),
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
  };
}

const STOP_WORDS = new Set([
  "para", "como", "esta", "este", "esto", "unas", "unos", "cerca", "zona", "santa",
  "donde", "tiene", "tenia", "lleva", "perdi", "perdio", "encontre", "encontro", "aviso",
]);

function classifyListing(title: string, description: string, explicitTags: string[]) {
  const folded = `${title} ${description}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  let category = { slug: "objetos", label: "Objetos" };
  if (/\b(perro|perra|gato|gata|cachorro|mascota|caniche|labrador|collar)\b/.test(folded)) {
    category = { slug: "mascotas", label: "Mascotas" };
  } else if (/\b(dni|documento|pasaporte|licencia|carnet|tarjeta|sube|billetera)\b/.test(folded)) {
    category = { slug: "documentos", label: "Documentos" };
  } else if (/\b(llave|llaves|llavero)\b/.test(folded)) {
    category = { slug: "llaves", label: "Llaves" };
  } else if (/\b(celular|telefono|iphone|samsung|auriculares|notebook|reloj)\b/.test(folded)) {
    category = { slug: "electronica", label: "Electrónica" };
  }

  const autoTags = folded
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 4 && !STOP_WORDS.has(word) && !/^\d+$/.test(word));
  const merged = Array.from(
    new Set([...explicitTags.map((t) => t.toLowerCase()), ...autoTags]),
  ).slice(0, 8);

  return { category, tags: merged };
}

@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async create(input: CreatePostInput, userId: string) {
    const rawDeleteToken = randomBytes(32).toString("base64url");
    const deletionTokenHash = hmacSha256Hex(this.env.TOKEN_SECRET, rawDeleteToken);
    const contactCiphertext = encryptContact(this.env.CONTACT_ENCRYPTION_KEY, input.contact);
    const searchText = `${input.title} ${input.description} ${input.locationLabel}`
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    const publicPhotoUrl =
      input.photoUrl ??
      (input.photoKey
        ? `${this.env.OBJECT_STORAGE_PUBLIC_BASE_URL.replace(/\/+$/, "")}/${input.photoKey}`
        : null);

    const { category, tags } = classifyListing(input.title, input.description, input.tags);
    let categoryId: string | undefined;
    try {
      const cat = await this.prisma.category.upsert({
        where: { slug: category.slug },
        update: {},
        create: { slug: category.slug, label: category.label },
        select: { id: true },
      });
      categoryId = cat.id;
    } catch {
      categoryId = undefined;
    }

    const created = await this.prisma.listing.create({
      data: {
        type: input.type,
        status: "ACTIVE",
        title: input.title,
        description: input.description,
        locationLabel: input.locationLabel,
        locationKind: input.locationKind,
        lat: input.lat,
        lng: input.lng,
        radiusM: input.radiusM ?? null,
        contactCiphertext,
        contactKind: input.contactKind,
        photoKey: input.photoKey ?? null,
        photoUrl: publicPhotoUrl,
        tags,
        searchText,
        deletionTokenHash,
        userId,
        ...(categoryId ? { categoryId } : {}),
      },
      select: DETAIL_SELECT,
    });

    await this.prisma.$executeRaw`
      UPDATE "listings"
      SET geom = ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography
      WHERE id = ${created.id}::uuid
    `;

    try {
      await this.prisma.listingChange.create({
        data: { listingId: created.id, listingType: created.type, kind: "CREATED" },
      });
    } catch {
      void 0;
    }

    return { listing: serializePublicListing(created), deleteToken: rawDeleteToken };
  }

  async getById(id: string, includeResolved = false) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      select: DETAIL_SELECT,
    });
    if (!listing || (!includeResolved && listing.status !== "ACTIVE")) {
      throw new NotFoundException({ title: "Aviso no encontrado" });
    }
    return serializePublicListing(listing);
  }

  async getDetail(id: string, sessionUserId?: string) {
    const row = await this.prisma.listing.findUnique({
      where: { id },
      select: {
        ...DETAIL_SELECT,
        userId: true,
        contactCiphertext: true,
        contactKind: true,
      },
    });
    if (!row) {
      throw new NotFoundException({ title: "Aviso no encontrado" });
    }

    const [prevRow, nextRow] = await Promise.all([
      this.prisma.listing.findFirst({
        where: {
          status: "ACTIVE",
          type: row.type,
          OR: [
            { createdAt: { gt: row.createdAt } },
            { createdAt: row.createdAt, id: { gt: row.id } },
          ],
        },
        select: { id: true, title: true },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
      this.prisma.listing.findFirst({
        where: {
          status: "ACTIVE",
          type: row.type,
          OR: [
            { createdAt: { lt: row.createdAt } },
            { createdAt: row.createdAt, id: { lt: row.id } },
          ],
        },
        select: { id: true, title: true },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
    ]);

    const geometry = {
      kind: row.locationKind,
      lat: row.lat,
      lng: row.lng,
      radiusM: row.radiusM,
    };

    const isOwner = Boolean(sessionUserId && row.userId && sessionUserId === row.userId);
    const resolved = row.status === "RESOLVED";
    const ownerContact =
      !resolved && isOwner
        ? {
            contact: decryptContact(this.env.CONTACT_ENCRYPTION_KEY, row.contactCiphertext),
            contactKind: row.contactKind,
          }
        : null;

    const { userId: _userId, contactCiphertext: _cipher, contactKind: _kind, ...publicRow } = row;
    void _userId;
    void _cipher;
    void _kind;

    return {
      listing: serializePublicListing(publicRow),
      geometry,
      adjacent: {
        previous: prevRow ? { ...prevRow, href: `/post/${prevRow.id}` } : null,
        next: nextRow ? { ...nextRow, href: `/post/${nextRow.id}` } : null,
      },
      isOwner,
      ownerContact,
    };
  }

  async incrementView(id: string) {
    const updated = await this.prisma.listing.updateMany({
      where: { id, status: "ACTIVE" },
      data: { viewCount: { increment: 1 } },
    });
    if (updated.count === 0) {
      throw new NotFoundException({ title: "Aviso no encontrado" });
    }
    return { ok: true };
  }

  async incrementShare(id: string) {
    const updated = await this.prisma.listing.updateMany({
      where: { id, status: "ACTIVE" },
      data: { shareCount: { increment: 1 } },
    });
    if (updated.count === 0) {
      throw new NotFoundException({ title: "Aviso no encontrado" });
    }
    return { ok: true };
  }

  async revealContact(id: string, requesterIp: string) {
    const allowed = await this.redis.checkRateLimit(`contact:${requesterIp}:${id}`, 10, 600);
    if (!allowed) {
      throw new HttpException(
        {
          title: "Demasiados intentos",
          detail: "Esperá unos minutos antes de pedir otro contacto.",
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const listing = await this.prisma.listing.findUnique({
      where: { id },
      select: {
        status: true,
        contactCiphertext: true,
        contactKind: true,
      },
    });
    if (!listing || listing.status !== "ACTIVE") {
      throw new NotFoundException({ title: "Contacto no disponible" });
    }

    const contact = decryptContact(this.env.CONTACT_ENCRYPTION_KEY, listing.contactCiphertext);
    await this.prisma.listing.update({
      where: { id },
      data: { revealCount: { increment: 1 } },
    });

    return { contact, contactKind: listing.contactKind };
  }

  async resolve(
    id: string,
    reason: "RECOVERED" | "GAVE_UP" | "UNKNOWN",
    deleteToken?: string,
    userId?: string,
  ) {
    const listingType = await this.assertCanManage(id, deleteToken, userId);
    await this.prisma.listing.update({
      where: { id },
      data: { status: "RESOLVED", resolvedReason: reason, resolvedAt: new Date() },
    });
    try {
      await this.prisma.listingChange.create({
        data: { listingId: id, listingType, kind: "RESOLVED" },
      });
    } catch {
      void 0;
    }
    return { ok: true, status: "RESOLVED" as const };
  }

  async remove(id: string, deleteToken?: string, userId?: string) {
    const listingType = await this.assertCanManage(id, deleteToken, userId);
    await this.prisma.listing.delete({ where: { id } });
    try {
      await this.prisma.listingChange.create({
        data: { listingId: id, listingType, kind: "DELETED" },
      });
    } catch {
      void 0;
    }
    return { ok: true };
  }

  private async assertCanManage(
    id: string,
    deleteToken?: string,
    userId?: string,
  ): Promise<"LOST" | "FOUND"> {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      select: { deletionTokenHash: true, userId: true, type: true },
    });
    if (!listing) {
      throw new NotFoundException({ title: "Aviso no encontrado" });
    }

    if (deleteToken) {
      const candidateHash = hmacSha256Hex(this.env.TOKEN_SECRET, deleteToken);
      if (!safeEqualHex(candidateHash, listing.deletionTokenHash)) {
        throw new UnauthorizedException({ title: "El enlace no corresponde a este aviso." });
      }
      return listing.type;
    }

    if (!userId) {
      throw new UnauthorizedException({ title: "Sesión o enlace privado requerido." });
    }
    if (listing.userId !== userId) {
      throw new UnauthorizedException({ title: "No podés modificar el aviso de otra cuenta." });
    }
    return listing.type;
  }
}
