import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import sharp from "sharp";
import { z } from "zod";

import { API_ENV } from "../../core/core.module";
import type { ApiEnv } from "../../core/env";
import { PrismaService } from "../../core/prisma.service";
import { ZodValidationPipe } from "../../core/zod-validation.pipe";
import type { AuthenticatedRequest } from "../auth/auth.types";
import { SessionGuard } from "../auth/session.guard";
import { MediaGuardService } from "./media-guard.service";
import { sha256Hex, signReceipt, verifyReceipt } from "./photo-receipt.util";
import { StorageService } from "./storage.service";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const RECEIPT_TTL_MS = 15 * 60 * 1000;

const presignSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/avif"]),
});

const boxSchema = z.object({
  x: z.number().int().min(0).max(1600),
  y: z.number().int().min(0).max(1600),
  width: z.number().int().min(1).max(1600),
  height: z.number().int().min(1).max(1600),
});

const finalizeJsonSchema = z.object({
  image: z.string().min(1),
  receipt: z.string().min(1).max(4096),
  boxes: z.array(boxSchema).max(100).default([]),
});

const reviewIdSchema = z.uuid("Identificador de revisión inválido");

@ApiTags("uploads")
@Controller("api/uploads")
@UseGuards(SessionGuard)
export class UploadsController {
  constructor(
    private readonly mediaGuard: MediaGuardService,
    private readonly storage: StorageService,
    private readonly prisma: PrismaService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  @Post("presign")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Create a presigned S3 upload URL" })
  presign(@Body(new ZodValidationPipe(presignSchema)) body: z.infer<typeof presignSchema>) {
    return this.storage.createPresignedUpload(body.contentType);
  }

  @Post("direct")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Direct sanitized WebP upload to S3" })
  async direct(@Req() req: AuthenticatedRequest) {
    let bytes: Buffer;
    if (Buffer.isBuffer(req.body)) {
      bytes = req.body;
    } else {
      const file = await req.file({ limits: { fileSize: MAX_UPLOAD_BYTES } });
      if (!file) {
        throw new BadRequestException({ title: "Falta adjuntar una foto." });
      }
      bytes = await file.toBuffer();
    }
    if (!bytes.length || bytes.length > MAX_UPLOAD_BYTES) {
      throw new BadRequestException({ title: "Elegí una foto de hasta 5 MB." });
    }
    const stored = await this.storage.sanitizeAndStoreWebp(bytes);
    return { key: stored.key, url: stored.url, contentType: "image/webp", bytes: stored.bytes };
  }

  @Post("analyze")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Analyze uploaded photo via Python FastAPI media-guard and issue signed receipt" })
  async analyze(@Req() req: AuthenticatedRequest) {
    let bytes: Buffer;
    if (Buffer.isBuffer(req.body)) {
      bytes = req.body;
    } else {
      const file = await req.file({ limits: { fileSize: MAX_UPLOAD_BYTES } });
      if (!file) {
        throw new BadRequestException({ title: "Falta adjuntar una foto." });
      }
      bytes = await file.toBuffer();
    }
    if (!bytes.length || bytes.length > MAX_UPLOAD_BYTES) {
      throw new BadRequestException({ title: "Elegí una foto de hasta 5 MB." });
    }

    let normalized: { data: Buffer; info: { width: number; height: number } };
    try {
      normalized = await sharp(bytes, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new BadRequestException({
        title: "Elegí una foto válida (JPG, PNG, WebP o AVIF).",
        detail: "Elegí una foto válida (JPG, PNG, WebP o AVIF).",
      });
    }

    const remote = await this.mediaGuard.analyzeImage(normalized.data, "image/png");
    if (!remote.moderation.ok) {
      throw new BadRequestException({
        title: "La foto contiene contenido explícito o inapropiado no permitido.",
      });
    }

    const { width, height } = normalized.info;
    const boxes = remote.boxes
      .map((box) => {
        const x = Math.max(0, box.x - 6);
        const y = Math.max(0, box.y - 6);
        return {
          x,
          y,
          width: Math.min(width - x, box.width + 12),
          height: Math.min(height - y, box.height + 12),
        };
      })
      .filter((box) => box.width > 0 && box.height > 0);

    const webp = await sharp(normalized.data, { limitInputPixels: 40_000_000 })
      .composite(
        boxes.map((box) => ({
          input: {
            create: {
              width: box.width,
              height: box.height,
              channels: 3 as const,
              background: "#ffffff",
            },
          },
          left: box.x,
          top: box.y,
        })),
      )
      .webp({ quality: 90 })
      .toBuffer();

    const receipt = signReceipt(this.env.TOKEN_SECRET, {
      stage: "analysis",
      userId: req.user!.id,
      hash: sha256Hex(webp),
      width,
      height,
      exp: Date.now() + RECEIPT_TTL_MS,
    });

    return {
      decision: "approve" as const,
      image: webp.toString("base64"),
      width,
      height,
      redactionCount: boxes.length,
      automaticBoxes: boxes,
      receipt,
    };
  }

  @Post("finalize")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Verify analysis receipt, apply manual redactions, and store WebP in S3" })
  async finalize(
    @Body(new ZodValidationPipe(finalizeJsonSchema)) body: z.infer<typeof finalizeJsonSchema>,
    @Req() req: AuthenticatedRequest,
  ) {
    const rawBytes = Buffer.from(body.image, "base64");
    const verified = verifyReceipt(this.env.TOKEN_SECRET, body.receipt, "analysis", req.user!.id);
    if (!verified || verified.hash !== sha256Hex(rawBytes)) {
      throw new BadRequestException({
        title: "La revisión venció o la foto cambió. Volvé a seleccionar la foto.",
      });
    }

    const stored = await this.storage.sanitizeAndStoreWebp(rawBytes, body.boxes);
    const expiresAt = new Date(Date.now() + RECEIPT_TTL_MS);

    await this.prisma.listingPhoto.create({
      data: {
        key: stored.key,
        ownerId: req.user!.id,
        state: "PENDING",
        dueAt: expiresAt,
      },
    });

    const finalReceipt = signReceipt(this.env.TOKEN_SECRET, {
      stage: "final",
      userId: req.user!.id,
      key: stored.key,
      hash: sha256Hex(stored.webp),
      width: verified.width,
      height: verified.height,
      exp: expiresAt.getTime(),
    });

    return {
      key: stored.key,
      contentType: "image/webp" as const,
      image: stored.webp.toString("base64"),
      expiresAt: expiresAt.toISOString(),
      receipt: finalReceipt,
    };
  }

  @Get("reviews/:id")
  @ApiOperation({ summary: "Read photo moderation review status for its owner" })
  async getReview(
    @Param("id", new ZodValidationPipe(reviewIdSchema)) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const review = await this.prisma.photoModerationReview.findFirst({
      where: { id, ownerId: req.user!.id },
      select: { id: true, status: true, createdAt: true, expiresAt: true },
    });
    if (!review) {
      throw new NotFoundException({ title: "Revisión no encontrada" });
    }
    return review;
  }

  @Delete("reviews/:id")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Cancel a pending photo moderation review" })
  async deleteReview(
    @Param("id", new ZodValidationPipe(reviewIdSchema)) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const deleted = await this.prisma.photoModerationReview.deleteMany({
      where: { id, ownerId: req.user!.id },
    });
    if (deleted.count === 0) {
      throw new NotFoundException({ title: "Revisión no encontrada" });
    }
    return { ok: true };
  }
}
