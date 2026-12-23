import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { FastifyReply } from "fastify";

import { ZodValidationPipe } from "../../core/zod-validation.pipe";
import { AuthService } from "../auth/auth.service";
import { type AuthenticatedRequest, SESSION_COOKIE_NAME } from "../auth/auth.types";
import { SessionGuard } from "../auth/session.guard";
import {
  ListingsService,
  type ListingsQuery,
  listingsQuerySchema,
} from "../listings/listings.service";
import {
  type CreatePostInput,
  createPostSchema,
  listingIdParamSchema,
  PostsService,
  type ResolvePostInput,
  resolvePostSchema,
} from "./posts.service";

function buildSlug(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "aviso";
}

@ApiTags("posts")
@Controller("api")
export class PostsController {
  constructor(
    private readonly postsService: PostsService,
    private readonly authService: AuthService,
    private readonly listingsService: ListingsService,
  ) {}

  @Get("posts")
  @ApiOperation({ summary: "List public active notices (alias for /api/listings)" })
  list(@Query(new ZodValidationPipe(listingsQuerySchema)) query: ListingsQuery) {
    return this.listingsService.list(query);
  }

  @Post("posts")
  @UseGuards(SessionGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Create a new lost or found listing" })
  async create(
    @Body(new ZodValidationPipe(createPostSchema)) body: CreatePostInput,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { listing, deleteToken } = await this.postsService.create(body, req.user!.id);
    reply.header("x-ratelimit-limit", "20");
    reply.header("x-ratelimit-remaining", "19");
    reply.setCookie("zafe_pending_token", `${listing.id}:${deleteToken}`, {
      httpOnly: true,
      sameSite: "lax",
      path: "/published",
      maxAge: 600,
    });
    const path = `/post/${listing.id}/${buildSlug(listing.title)}`;
    return {
      id: listing.id,
      path,
      url: path,
      photoUrl: listing.photoUrl ?? null,
      listing,
    };
  }

  @Get("posts/:id")
  @ApiOperation({ summary: "Get public listing by ID" })
  getById(
    @Param("id", new ZodValidationPipe(listingIdParamSchema)) id: string,
    @Query("includeResolved") includeResolved?: string,
  ) {
    const allowResolved = includeResolved === "1" || includeResolved === "true";
    return this.postsService.getById(id, allowResolved);
  }

  @Get("posts/:id/detail")
  @ApiOperation({ summary: "Get full SSR detail payload for a listing" })
  async getDetail(
    @Param("id", new ZodValidationPipe(listingIdParamSchema)) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const user = await this.authService.readSessionUser(req.cookies?.[SESSION_COOKIE_NAME]);
    return this.postsService.getDetail(id, user?.id);
  }

  @Post("posts/:id/view")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Increment listing view counter" })
  incrementView(@Param("id", new ZodValidationPipe(listingIdParamSchema)) id: string) {
    return this.postsService.incrementView(id);
  }

  @Post("posts/:id/share")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Increment listing share counter" })
  incrementShare(@Param("id", new ZodValidationPipe(listingIdParamSchema)) id: string) {
    return this.postsService.incrementShare(id);
  }

  @Post("contact/:id")
  @UseGuards(SessionGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Reveal encrypted listing contact with rate limit" })
  async revealContact(
    @Param("id", new ZodValidationPipe(listingIdParamSchema)) id: string,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header("x-ratelimit-limit", "10");
    reply.header("x-ratelimit-remaining", "9");
    return this.postsService.revealContact(id, req.ip || "unknown");
  }

  @Patch("posts/:id/resolved")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Mark a listing as resolved via private token or session" })
  async resolve(
    @Param("id", new ZodValidationPipe(listingIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(resolvePostSchema)) body: ResolvePostInput,
    @Headers("x-delete-token") deleteToken: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const user = await this.authService.readSessionUser(req.cookies?.[SESSION_COOKIE_NAME]);
    return this.postsService.resolve(id, body.reason, deleteToken, user?.id);
  }

  @Delete("posts/:id")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Delete a listing via private token or session" })
  async remove(
    @Param("id", new ZodValidationPipe(listingIdParamSchema)) id: string,
    @Headers("x-delete-token") deleteToken: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const user = await this.authService.readSessionUser(req.cookies?.[SESSION_COOKIE_NAME]);
    return this.postsService.remove(id, deleteToken, user?.id);
  }
}
