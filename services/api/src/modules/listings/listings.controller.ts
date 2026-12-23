import { Controller, Get, Query, Req, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { ZodValidationPipe } from "../../core/zod-validation.pipe";
import type { AuthenticatedRequest } from "../auth/auth.types";
import { SessionGuard } from "../auth/session.guard";
import { type ListingsQuery, ListingsService, listingsQuerySchema } from "./listings.service";

@ApiTags("listings")
@Controller("api/listings")
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Get()
  @ApiOperation({ summary: "List active public notices with cursor pagination" })
  list(@Query(new ZodValidationPipe(listingsQuerySchema)) query: ListingsQuery) {
    return this.listingsService.list(query);
  }

  @Get("home")
  @ApiOperation({ summary: "Aggregated SSR payload for the home page" })
  home(@Query(new ZodValidationPipe(listingsQuerySchema)) query: ListingsQuery) {
    return this.listingsService.home(query);
  }

  @Get("mine")
  @UseGuards(SessionGuard)
  @ApiOperation({ summary: "List notices published by the authenticated user" })
  mine(@Req() req: AuthenticatedRequest) {
    return this.listingsService.mine(req.user!.id);
  }

  @Get("sitemap")
  @ApiOperation({ summary: "Return active listing IDs and timestamps for sitemap generation" })
  sitemap() {
    return this.listingsService.sitemap();
  }
}
