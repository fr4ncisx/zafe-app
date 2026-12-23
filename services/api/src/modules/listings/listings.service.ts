import { Injectable } from "@nestjs/common";
import { z } from "zod";

import { PrismaService } from "../../core/prisma.service";

export const listingsQuerySchema = z.object({
  type: z.enum(["LOST", "FOUND"]).optional(),
  q: z.string().trim().max(120).optional(),
  tag: z.union([z.string().trim().max(60), z.array(z.string().trim().max(60))]).optional(),
  category: z.string().trim().max(60).optional(),
  kind: z.enum(["POINT", "AREA", "ROUTE"]).optional(),
  from: z.string().trim().max(40).optional(),
  to: z.string().trim().max(40).optional(),
  order: z.enum(["recent", "oldest", "views"]).default("recent"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
  includeResolved: z
    .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
    .optional()
    .transform((v) => v === true || v === "true" || v === "1"),
});

export type ListingsQuery = z.infer<typeof listingsQuerySchema>;

const PUBLIC_LISTING_SELECT = {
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

function serializeListing<T extends { createdAt: Date; resolvedAt: Date | null; tags: string[] }>(row: T) {
  return {
    ...row,
    tags: row.tags.filter((tag) => !/^[0-9a-f]{8}$/i.test(tag)),
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
  };
}

@Injectable()
export class ListingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListingsQuery) {
    const rawTags = Array.isArray(query.tag)
      ? query.tag
      : query.tag
        ? query.tag.split(",").map((t) => t.trim())
        : [];
    const normalizedTags = rawTags.filter(Boolean).map((t) => t.toLowerCase());

    const createdAtFilter: { gte?: Date; lte?: Date } = {};
    if (query.from) {
      const fromDate = new Date(query.from);
      if (!Number.isNaN(fromDate.getTime())) createdAtFilter.gte = fromDate;
    }
    if (query.to) {
      const toDate = new Date(query.to);
      if (!Number.isNaN(toDate.getTime())) createdAtFilter.lte = toDate;
    }

    const searchTerms = query.q
      ? query.q
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean)
      : [];

    const where = {
      ...(query.includeResolved ? {} : { status: "ACTIVE" as const }),
      ...(query.type ? { type: query.type } : {}),
      ...(normalizedTags.length > 0 ? { tags: { hasEvery: normalizedTags } } : {}),
      ...(query.category ? { category: { slug: query.category } } : {}),
      ...(query.kind ? { locationKind: query.kind } : {}),
      ...(createdAtFilter.gte || createdAtFilter.lte ? { createdAt: createdAtFilter } : {}),
      ...(searchTerms.length > 0
        ? {
            AND: searchTerms.map((term) => ({
              searchText: { contains: term, mode: "insensitive" as const },
            })),
          }
        : {}),
    };

    const orderBy =
      query.order === "oldest"
        ? [{ createdAt: "asc" as const }, { id: "asc" as const }]
        : query.order === "views"
          ? [{ viewCount: "desc" as const }, { createdAt: "desc" as const }]
          : [{ createdAt: "desc" as const }, { id: "desc" as const }];

    const [total, rows] = await Promise.all([
      this.prisma.listing.count({ where }),
      this.prisma.listing.findMany({
        where,
        select: PUBLIC_LISTING_SELECT,
        orderBy,
        take: query.limit + 1,
        ...(query.cursor
          ? { cursor: { id: query.cursor }, skip: 1 }
          : { skip: (query.page - 1) * query.limit }),
      }),
    ]);

    const hasMore = rows.length > query.limit;
    const items = (hasMore ? rows.slice(0, query.limit) : rows).map(serializeListing);
    const nextCursor = hasMore ? items[items.length - 1]?.id ?? null : null;
    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      hasNext: hasMore || query.page < totalPages,
      hasPrevious: query.page > 1,
      nextCursor,
    };
  }

  async home(query: ListingsQuery) {
    const type = query.type ?? "LOST";
    const [page, lost, found, recovered, featuredRows, categoryRows, tagRows] = await Promise.all([
      this.list({ ...query, type }),
      this.prisma.listing.count({ where: { status: "ACTIVE", type: "LOST" } }),
      this.prisma.listing.count({ where: { status: "ACTIVE", type: "FOUND" } }),
      this.prisma.listing.count({ where: { status: "RESOLVED", resolvedReason: "RECOVERED" } }),
      this.prisma.listing.findMany({
        where: { status: "ACTIVE", photoUrl: { not: null } },
        select: PUBLIC_LISTING_SELECT,
        orderBy: [{ revealCount: "desc" }, { createdAt: "desc" }],
        take: 6,
      }),
      this.prisma.category.findMany({
        select: {
          slug: true,
          label: true,
          _count: { select: { listings: { where: { status: "ACTIVE", type } } } },
        },
        orderBy: { label: "asc" },
      }),
      this.prisma.listing.findMany({
        where: { status: "ACTIVE", type },
        select: { tags: true },
        take: 500,
      }),
    ]);

    const categories = categoryRows
      .filter((c) => c._count.listings > 0)
      .map((c) => ({ slug: c.slug, label: c.label, count: c._count.listings }));

    const tagCounts = new Map<string, number>();
    for (const row of tagRows) {
      for (const rawTag of row.tags) {
        if (/^[0-9a-f]{8}$/i.test(rawTag)) continue;
        tagCounts.set(rawTag, (tagCounts.get(rawTag) ?? 0) + 1);
      }
    }
    const tags = Array.from(tagCounts.entries())
      .filter(([, count]) => count >= 2)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
      .slice(0, 20);

    return {
      page,
      counts: { lost, found },
      tags,
      recovered,
      featured: featuredRows.map(serializeListing),
      categories,
    };
  }

  async mine(userId: string) {
    const rows = await this.prisma.listing.findMany({
      where: { userId },
      select: PUBLIC_LISTING_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    });
    return { items: rows.map(serializeListing) };
  }

  async sitemap() {
    const rows = await this.prisma.listing.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, title: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 5000,
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        title: row.title,
        updatedAt: row.updatedAt.toISOString(),
      })),
    };
  }
}
