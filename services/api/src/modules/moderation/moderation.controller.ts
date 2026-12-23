import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { z } from "zod";

import { API_ENV } from "../../core/core.module";
import type { ApiEnv } from "../../core/env";
import { PrismaService } from "../../core/prisma.service";
import { ZodValidationPipe } from "../../core/zod-validation.pipe";
import type { AuthenticatedRequest } from "../auth/auth.types";
import { Roles, RolesGuard } from "../auth/roles.guard";
import { SessionGuard } from "../auth/session.guard";

const reviewIdSchema = z.uuid("Identificador de revisión inválido");

const decisionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
});

type DecisionInput = z.infer<typeof decisionSchema>;

@ApiTags("moderation")
@Controller("api/moderation")
@UseGuards(SessionGuard, RolesGuard)
export class ModerationController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  @Get("photos")
  @Roles("MODERATOR", "ADMIN")
  @ApiOperation({ summary: "List pending photo moderation reviews" })
  async listPending() {
    if (this.env.PHOTO_MODERATION_PILOT !== "1") {
      throw new NotFoundException({ title: "Moderación no habilitada" });
    }
    const rows = await this.prisma.photoModerationReview.findMany({
      where: { status: "PENDING", expiresAt: { gt: new Date() } },
      select: { id: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 50,
    });
    return {
      items: rows.map((row) => ({ id: row.id, createdAt: row.createdAt.toISOString() })),
    };
  }

  @Patch("photos/:id")
  @Roles("MODERATOR", "ADMIN")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Approve or reject a queued photo review" })
  async decide(
    @Param("id", new ZodValidationPipe(reviewIdSchema)) id: string,
    @Body(new ZodValidationPipe(decisionSchema)) body: DecisionInput,
    @Req() req: AuthenticatedRequest,
  ) {
    const existing = await this.prisma.photoModerationReview.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!existing) {
      throw new NotFoundException({ title: "Revisión no encontrada" });
    }
    const updated = await this.prisma.photoModerationReview.update({
      where: { id },
      data: { status: body.decision },
      select: { id: true, status: true, ownerId: true },
    });
    return { ...updated, actorId: req.user!.id };
  }
}
