import "dotenv/config";

import { createCipheriv, createHmac, randomBytes } from "node:crypto";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { listingSearchText } from "@/lib/search";
import { readListing } from "@/lib/tagger";
import { createListingSchema, type CreateListingInput } from "@/validations/listing";
import {
  invalidateLocalListingCache,
  publishLocalListingReset,
} from "./local-listing-cache";

const databaseUrl = process.env.DATABASE_URL ?? "";
const contactKey = Buffer.from(process.env.CONTACT_ENCRYPTION_KEY ?? "", "base64");
const tokenSecret = Buffer.from(process.env.TOKEN_SECRET ?? "", "base64");

function assertLocalDatabase(): void {
  try {
    const url = new URL(databaseUrl);

    if (
      !["127.0.0.1", "localhost"].includes(url.hostname) ||
      url.port !== "54322" ||
      url.pathname !== "/postgres"
    ) {
      throw new Error();
    }
  } catch {
    throw new Error(
      "Demo listing seeding is restricted to the local PostGIS database on port 54322.",
    );
  }
}

if (contactKey.byteLength !== 32 || tokenSecret.byteLength !== 32) {
  throw new Error("CONTACT_ENCRYPTION_KEY and TOKEN_SECRET must each decode to 32 bytes.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
let databaseMutated = false;

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const image = (id: string) => `https://images.unsplash.com/${id}?w=900&q=80`;

function encryptDemoContact(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", contactKey, iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `v1:${Buffer.concat([iv, tag, ciphertext]).toString("base64")}`;
}

function demoTokenHash(): string {
  return createHmac("sha256", tokenSecret).update(randomBytes(32)).digest("hex");
}

type DemoTemplate = {
  type: "LOST" | "FOUND";
  title: string;
  description: string;
  locationLabel: string;
  lat: number;
  lng: number;
  photoUrl: string;
  ageMs: number;
};

const templates: DemoTemplate[] = [
  {
    type: "LOST",
    title: "Perro labrador mestizo dorado",
    description: "Se perdió cerca de la Costanera Este. Tiene collar negro y responde al nombre de Simón.",
    locationLabel: "Costanera Este • Playa y Reserva",
    lat: -31.6371,
    lng: -60.6768,
    photoUrl: image("photo-1552053831-71594a27632d"),
    ageMs: 35 * SECOND,
  },
  {
    type: "LOST",
    title: "Gato atigrado gris con ojos verdes",
    description: "Se escapó de un balcón por calle Necochea. Es miedoso pero muy cariñoso.",
    locationLabel: "Barrio Candioti Sur • Necochea y Balcarce",
    lat: -31.643,
    lng: -60.692,
    photoUrl: image("photo-1514888286974-6c03e2ca1dba"),
    ageMs: 4 * MINUTE,
  },
  {
    type: "LOST",
    title: "Billetera de cuero marrón con DNI",
    description: "Extraviada en la zona comercial de la peatonal. Contiene tarjetas y documentación personal.",
    locationLabel: "Barrio Centro • Peatonal San Martín y Mendoza",
    lat: -31.6491,
    lng: -60.7074,
    photoUrl: image("photo-1627123424574-724758594e93"),
    ageMs: 22 * MINUTE,
  },
  {
    type: "LOST",
    title: "Llaves con cinta azul y llavero",
    description: "Juego de cuatro llaves con cinta azul y un llavero metálico en la zona de la plaza.",
    locationLabel: "Barrio Constituyentes • Plaza Constituyentes (Urquiza y Junín)",
    lat: -31.6375,
    lng: -60.7106,
    photoUrl: image("photo-1582139329536-e7284fece509"),
    ageMs: 50 * MINUTE,
  },
  {
    type: "LOST",
    title: "Mochila urbana impermeable negra",
    description: "Olvidada en el hall central de la terminal. Tiene un termo de acero y cuadernos de estudio.",
    locationLabel: "Barrio Centro • Terminal de Ómnibus General Manuel Belgrano",
    lat: -31.6432,
    lng: -60.7003,
    photoUrl: image("photo-1553062407-98eeb64c6a62"),
    ageMs: 2 * HOUR,
  },
  {
    type: "LOST",
    title: "Anteojos de sol marco carey",
    description: "Se cayeron de la bicicleta mientras andaba por el paseo de la costanera cerca del faro.",
    locationLabel: "Barrio Siete Jefes • Costanera Oeste (Av. Almirante Brown)",
    lat: -31.6296,
    lng: -60.6784,
    photoUrl: image("photo-1511499767150-a48a237f0083"),
    ageMs: 5 * HOUR,
  },
  {
    type: "LOST",
    title: "Auriculares inalámbricos blancos",
    description: "Estuche blanco con auriculares bluetooth extraviado cerca del bulevar y Güemes.",
    locationLabel: "Barrio Candioti Norte • Bulevar Gálvez y Güemes",
    lat: -31.638,
    lng: -60.6946,
    photoUrl: image("photo-1590658268037-6bf12165a8df"),
    ageMs: 14 * HOUR,
  },
  {
    type: "LOST",
    title: "Campera de jean azul clásica",
    description: "Olvidada sobre un banco de madera en el sector de juegos del parque.",
    locationLabel: "Barrio Sargento Cabral • Parque Federal",
    lat: -31.6222,
    lng: -60.6957,
    photoUrl: image("photo-1576995853123-5a10305d93c0"),
    ageMs: 1 * DAY,
  },
  {
    type: "LOST",
    title: "Carpeta con apuntes universitarios",
    description: "Carpeta negra con hojas de bioingeniería olvidada en las mesas del comedor de la UNL.",
    locationLabel: "Barrio El Pozo • Ciudad Universitaria UNL",
    lat: -31.6403,
    lng: -60.6725,
    photoUrl: image("photo-1589829545856-d10d557cf95f"),
    ageMs: 3 * DAY,
  },
  {
    type: "LOST",
    title: "Cámara fotográfica compacta",
    description: "Cámara compacta plateada en funda gris olvidada cerca de las barandas del puente.",
    locationLabel: "Barrio Siete Jefes • Puente Colgante",
    lat: -31.6397,
    lng: -60.6828,
    photoUrl: image("photo-1526170375885-4d8ecf77b99f"),
    ageMs: 6 * DAY,
  },
  {
    type: "FOUND",
    title: "Caniche blanco con collar rojo",
    description: "Encontrado desorientado frente a la basílica. Está bien alimentado y protegido.",
    locationLabel: "Barrio Guadalupe • Basílica Nuestra Señora de Guadalupe",
    lat: -31.6043,
    lng: -60.6719,
    photoUrl: image("photo-1583511655857-d19b40a7a54e"),
    ageMs: 50 * SECOND,
  },
  {
    type: "FOUND",
    title: "Gato naranja en un patio",
    description: "Gatito naranja macho muy sociable que apareció pidiendo comida en un jardín.",
    locationLabel: "Barrio Sargento Cabral • Gral. Paz y Salvador del Carril",
    lat: -31.619,
    lng: -60.695,
    photoUrl: image("photo-1546182990-dffeafbe841d"),
    ageMs: 8 * MINUTE,
  },
  {
    type: "FOUND",
    title: "Cartera de mano color suela",
    description: "Encontrada sobre el mostrador de un comercio. Se busca a la titular de las credenciales.",
    locationLabel: "Barrio Centro • San Jerónimo y Tucumán",
    lat: -31.648,
    lng: -60.708,
    photoUrl: image("photo-1584917865442-de89df76afd3"),
    ageMs: 30 * MINUTE,
  },
  {
    type: "FOUND",
    title: "Reloj pulsera deportivo negro",
    description: "Encontrado en el césped del circuito aeróbico del parque del sur.",
    locationLabel: "Barrio Sur • Parque del Sur Manuel Belgrano",
    lat: -31.6624,
    lng: -60.7087,
    photoUrl: image("photo-1523275335684-37898b6baf30"),
    ageMs: 1 * HOUR,
  },
  {
    type: "FOUND",
    title: "Paraguas negro plegable reforzado",
    description: "Quedó guardado en el sector de boleterías luego del evento del fin de semana.",
    locationLabel: "Barrio Candioti Norte • Estación Belgrano (Bv. Gálvez y Avellaneda)",
    lat: -31.6376,
    lng: -60.6871,
    photoUrl: image("photo-1534447677768-be436bb09401"),
    ageMs: 4 * HOUR,
  },
  {
    type: "FOUND",
    title: "Bufanda tejida mostaza",
    description: "Encontrada sobre una pérgola de la plaza. Está limpia y en perfecto estado.",
    locationLabel: "Barrio Centro • Plaza España (Rivadavia e Hipólito Yrigoyen)",
    lat: -31.6423,
    lng: -60.7024,
    photoUrl: image("photo-1608256246200-53e635b5b65f"),
    ageMs: 9 * HOUR,
  },
  {
    type: "FOUND",
    title: "Termo de acero inoxidable con stickers",
    description: "Encontrado sobre una mesa del cantero central en el paseo peatonal.",
    locationLabel: "Barrio San Martín • Paseo Escalante (Facundo Zuviría)",
    lat: -31.6196,
    lng: -60.7044,
    photoUrl: image("photo-1517256064527-09c73fc73e38"),
    ageMs: 18 * HOUR,
  },
  {
    type: "FOUND",
    title: "Valija de cabina rígida",
    description: "Encontrada en las inmediaciones del shopping del puerto junto al estacionamiento.",
    locationLabel: "Barrio Puerto • Dique 1 (Shopping La Ribera)",
    lat: -31.6505,
    lng: -60.7005,
    photoUrl: image("photo-1565557623262-b51c2513a641"),
    ageMs: 1 * DAY,
  },
  {
    type: "FOUND",
    title: "Bicicleta playera rodado 26 verde",
    description: "Encontrada apoyada en la reja perimetral del parque. Se solicita descripción para retirar.",
    locationLabel: "Barrio Roma • Parque Juan de Garay",
    lat: -31.6365,
    lng: -60.7199,
    photoUrl: image("photo-1485965120184-e220f721d03e"),
    ageMs: 2 * DAY,
  },
  {
    type: "FOUND",
    title: "Mochila escolar con cartuchera",
    description: "Olvidada en los bancos de acceso de la facultad. Contiene útiles y carpeta escolar.",
    locationLabel: "Barrio Constituyentes • FIQ - UNL (Santiago del Estero 2829)",
    lat: -31.6373,
    lng: -60.7072,
    photoUrl: image("photo-1544816155-12df9643f363"),
    ageMs: 5 * DAY,
  },
];

type SeededListing = {
  input: CreateListingInput;
  photoUrl: string;
  ageMs: number;
  resolved: boolean;
  resolvedReason: "RECOVERED" | "GAVE_UP" | null;
};

const LOST_COUNT = 150;
const FOUND_COUNT = 50;
const RESOLVED_COUNT = 30;

const places = [
  { label: "Barrio Constituyentes • Plaza Constituyentes (Urquiza y Junín)", shortName: "Plaza Constituyentes", lat: -31.6375, lng: -60.7106 },
  { label: "Barrio Centro • Peatonal San Martín y Mendoza", shortName: "Peatonal San Martín", lat: -31.6491, lng: -60.7074 },
  { label: "Barrio Centro • Terminal de Ómnibus General Manuel Belgrano", shortName: "Terminal de Ómnibus", lat: -31.6432, lng: -60.7003 },
  { label: "Barrio Candioti Norte • Bulevar Gálvez y Güemes", shortName: "Bulevar Gálvez", lat: -31.638, lng: -60.6946 },
  { label: "Barrio Sargento Cabral • Parque Federal", shortName: "Parque Federal", lat: -31.6222, lng: -60.6957 },
  { label: "Barrio Centro • Plaza España (Rivadavia e Hipólito Yrigoyen)", shortName: "Plaza España", lat: -31.6423, lng: -60.7024 },
  { label: "Barrio San Martín • Paseo Escalante (Facundo Zuviría)", shortName: "Paseo Escalante", lat: -31.6196, lng: -60.7044 },
  { label: "Barrio Roma • Parque Juan de Garay", shortName: "Parque Juan de Garay", lat: -31.6365, lng: -60.7199 },
] as const;

function makeListing(type: "LOST" | "FOUND", index: number): SeededListing {
  const typeTemplates = templates.filter((template) => template.type === type);
  const template = typeTemplates[index % typeTemplates.length];
  const place = places[(index * 7 + Math.floor(index / typeTemplates.length)) % places.length];
  const sequence = String(index + 1).padStart(3, "0");
  const title = `${template.title} en ${place.shortName} ${sequence}`;
  const description = `${template.description} Referencia de muestra ${sequence}.`;
  const input = createListingSchema.parse({
    type,
    title,
    description,
    locationLabel: place.label,
    locationKind: "POINT",
    lat: place.lat,
    lng: place.lng,
    contact: "+54 342 555 0101",
    contactKind: "WHATSAPP",
  });
  const resolved = type === "LOST" && index < RESOLVED_COUNT;

  return {
    input,
    photoUrl: template.photoUrl,
    ageMs: (resolved ? 3 + (index % 27) : 1 + ((index * 7) % 28)) * DAY,
    resolved,
    resolvedReason: resolved ? (index % 2 === 0 ? "RECOVERED" : "GAVE_UP") : null,
  };
}

const listings: SeededListing[] = [
  ...Array.from({ length: LOST_COUNT }, (_, index) => makeListing("LOST", index)),
  ...Array.from({ length: FOUND_COUNT }, (_, index) => makeListing("FOUND", index)),
];

async function verifyImages(): Promise<void> {
  const photoUrls = [...new Set(listings.map(({ photoUrl }) => photoUrl))];
  const unavailable: string[] = [];

  for (let index = 0; index < photoUrls.length; index += 5) {
    const batch = photoUrls.slice(index, index + 5);
    const results = await Promise.all(
      batch.map(async (url) => {
        try {
          const response = await fetch(url, {
            method: "HEAD",
            signal: AbortSignal.timeout(10_000),
          });
          const contentType = response.headers.get("content-type") ?? "";

          return response.ok && contentType.toLowerCase().startsWith("image/") ? null : url;
        } catch {
          return url;
        }
      }),
    );

    unavailable.push(...results.filter((url): url is string => url !== null));
  }

  if (unavailable.length > 0) {
    throw new Error(
      `${unavailable.length} demo image URLs could not be verified; the local database was not modified.`,
    );
  }
}

async function main() {
  assertLocalDatabase();
  await verifyImages();
  await prisma.listing.deleteMany({});
  databaseMutated = true;
  await prisma.category.deleteMany({});

  for (const demo of listings) {
    const { input } = demo;
    const read = readListing(input);
    const category = read.category
      ? await prisma.category.upsert({
          where: { slug: read.category },
          create: { slug: read.category, label: read.category },
          update: {},
          select: { id: true },
        })
      : null;

    const anchorTime =
      process.env.SEED_FIXED_DATES === "1"
        ? new Date("2026-11-01T12:00:00.000Z").getTime()
        : Date.now();
    const createdAt = new Date(anchorTime - demo.ageMs);
    const resolvedAt = demo.resolved ? new Date(createdAt.getTime() + 12 * HOUR) : null;

    const created = await prisma.listing.create({
      data: {
        type: input.type,
        status: demo.resolved ? "RESOLVED" : "ACTIVE",
        title: input.title,
        description: input.description,
        locationLabel: input.locationLabel,
        searchText: listingSearchText({ ...input, tags: read.tags }),
        tags: read.tags,
        category: category ? { connect: { id: category.id } } : undefined,
        locationKind: "POINT",
        lat: input.lat,
        lng: input.lng,
        contactCiphertext: encryptDemoContact("+54 342 555 0101"),
        contactKind: "WHATSAPP",
        photoKey: null,
        photoUrl: demo.photoUrl,
        deletionTokenHash: demoTokenHash(),
        expiresAt: null,
        resolvedAt,
        resolvedReason: demo.resolvedReason,
        createdAt,
        updatedAt: resolvedAt ?? createdAt,
      },
      select: { id: true },
    });

    await prisma.$executeRaw`
      UPDATE listings
      SET geom = ST_GeogFromText(${`SRID=4326;POINT(${input.lng} ${input.lat})`})
      WHERE id = ${created.id}::uuid
    `;
  }

  console.log(
    `Seeded ${LOST_COUNT} lost listings (${RESOLVED_COUNT} resolved) and ${FOUND_COUNT} found listings. Every notice has a verified image.`,
  );
}

try {
  await main();
} finally {
  try {
    if (databaseMutated) {
      await publishLocalListingReset(prisma);
      await invalidateLocalListingCache(tokenSecret);
    }
  } finally {
    await prisma.$disconnect();
  }
}
