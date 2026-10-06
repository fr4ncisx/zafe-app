import "server-only";

import { unstable_cache } from "next/cache";

import { prisma } from "@/lib/prisma";
import { buildSearchTerms } from "@/lib/search";
import type { ListingQuery } from "@/validations/listing-query";

import { Prisma, type Prisma as PrismaTypes } from "@/generated/prisma/client";

/** Listing pages and the api read through a five minute cache. */
export const LISTING_REVALIDATE_SECONDS = 300;

/**
 * Cache tags, shared with the lifecycle service.
 *
 * One tag for every listing is deliberate: `unstable_cache` fixes its tags when
 * the function is wrapped, so a per-listing tag is not available. Every
 * mutation invalidates the whole tag, which is cheap at this scale and keeps
 * the invalidation logic in one place.
 */
export const LISTINGS_TAG = "listings";

/**
 * Everything a visitor is allowed to read. Contact ciphertext and the token
 * hash are deliberately absent, so they cannot leak through a stray spread.
 *
 * Dates are ISO strings on purpose: these results go through the data cache,
 * which serializes them, and a `Date` that silently turns into a string is a
 * runtime error waiting to happen.
 */
const publicListingSelect = {
  id: true,
  type: true,
  status: true,
  // The category relation is narrowed to its two public columns, never spread.
  category: { select: { slug: true, label: true } },
  tags: true,
  title: true,
  description: true,
  locationLabel: true,
  locationKind: true,
  lat: true,
  lng: true,
  radiusM: true,
  photoUrl: true,
  createdAt: true,
  resolvedAt: true,
} satisfies Prisma.ListingSelect;

type ListingRow = {
  id: string;
  type: "LOST" | "FOUND";
  status: "ACTIVE" | "RESOLVED";
  title: string;
  description: string;
  locationLabel: string;
  locationKind: "POINT" | "AREA" | "ROUTE";
  lat: number;
  lng: number;
  radiusM: number | null;
  photoUrl: string;
  createdAt: Date;
  resolvedAt: Date | null;
  /** Attributes the tagger read out of the text. Public: they are the chips. */
  tags: string[];
  /** What kind of thing it is, or null when the text did not say. */
  category: { slug: string; label: string } | null;
};

export type PublicListing = Omit<ListingRow, "createdAt" | "resolvedAt"> & {
  /** ISO 8601 timestamp. */
  createdAt: string;
  /** ISO 8601 timestamp, or null when the listing is not resolved. */
  resolvedAt: string | null;
};

function toPublicListing(row: ListingRow | null): PublicListing | null {
  if (!row) {
    return null;
  }

  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
  };
}

export type ListingPage = {
  items: PublicListing[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ListingGeometry = {
  kind: "POINT" | "AREA" | "ROUTE";
  lat: number;
  lng: number;
  radiusM: number | null;
  /** `[lng, lat]` pairs. Only populated for drawn routes. */
  line: [number, number][] | null;
};

function buildWhere(query: ListingQuery): PrismaTypes.ListingWhereInput {
  const where: PrismaTypes.ListingWhereInput = {
    status: query.includeResolved ? undefined : "ACTIVE",
  };

  if (query.type) {
    where.type = query.type;
  }

  if (query.category) {
    where.category = { slug: query.category };
  }

  // A notice carrying any of the chosen tags. `hasSome` compiles to the `&&`
  // operator the GIN index on `tags` answers.
  if (query.tags && query.tags.length > 0) {
    where.tags = { hasSome: query.tags };
  }

  if (query.kind) {
    where.locationKind = query.kind;
  }

  // One `contains` per searched word against the folded copy, so every word has
  // to be there and the order the visitor typed does not matter. `camara` finds
  // "Cámara" because both sides were folded.
  const terms = buildSearchTerms(query.q);

  if (terms.length > 0) {
    where.AND = terms.map((term) => ({ searchText: { contains: term } }));
  }

  if (query.from || query.to) {
    where.createdAt = {
      ...(query.from ? { gte: query.from } : {}),
      ...(query.to ? { lte: query.to } : {}),
    };
  }

  return where;
}

/**
 * The order the visitor asked for.
 *
 * A pure function so the mapping is pinned by a unit test instead of by reading
 * the call site. `id` breaks the tie on purpose: two avisos published in the same
 * millisecond would otherwise swap places between page 1 and page 2, which looks
 * like a pagination that loses results. The uuid is an arbitrary order, and an
 * arbitrary order that does not move is exactly what is needed here.
 */
export function buildOrderBy(
  order: ListingQuery["order"],
): PrismaTypes.ListingOrderByWithRelationInput[] {
  return [
    { createdAt: order === "oldest" ? "asc" : "desc" },
    { id: order === "oldest" ? "asc" : "desc" },
  ];
}

/*
 * Query layer. These functions hold the SQL and no caching, which is what makes
 * them testable against a real database. The cached wrappers at the bottom are
 * what pages and routes call.
 */

export async function runListingQuery(
  query: ListingQuery,
): Promise<ListingPage> {
  const where = buildWhere(query);
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await prisma.$transaction([
    prisma.listing.findMany({
      where,
      select: publicListingSelect,
      orderBy: buildOrderBy(query.order),
      skip,
      take: query.limit,
    }),
    prisma.listing.count({ where }),
  ]);

  return {
    items: (items as ListingRow[]).map(
      (row) => toPublicListing(row) as PublicListing,
    ),
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

/** Single listing for the detail page. Returns null when it does not exist. */
export async function runPublicListingQuery(
  id: string,
  options: { includeResolved?: boolean } = {},
): Promise<PublicListing | null> {
  const listing = await prisma.listing.findFirst({
    where: {
      id,
      status: options.includeResolved ? undefined : "ACTIVE",
    },
    select: publicListingSelect,
  });

  return toPublicListing(listing as ListingRow | null);
}

export async function runActiveCounts(): Promise<{
  lost: number;
  found: number;
  total: number;
}> {
  const [lost, found] = await Promise.all([
    prisma.listing.count({ where: { status: "ACTIVE", type: "LOST" } }),
    prisma.listing.count({ where: { status: "ACTIVE", type: "FOUND" } }),
  ]);

  return { lost, found, total: lost + found };
}

/**
 * How many people actually got their thing back.
 *
 * A lost notice that was resolved and whose owner said they recovered it. The
 * reason is the whole point: closing a notice is one button that means both
 * "someone found it" and "I gave up", and counting the second as the first
 * produces a number that congratulates people who recovered nothing. Rows written
 * before the question existed carry no reason and are counted as nothing.
 */
export async function runRecoveredCount(): Promise<number> {
  return prisma.listing.count({
    where: { type: "LOST", status: "RESOLVED", resolvedReason: "RECOVERED" },
  });
}

export const countRecovered = unstable_cache(
  async () => runRecoveredCount(),
  ["recovered-count"],
  { revalidate: LISTING_REVALIDATE_SECONDS, tags: [LISTINGS_TAG] },
);

/** How many notices carry a tag before it is offered as a chip. */
export const MIN_TAG_OCCURRENCES = 2;

/**
 * The tags worth offering as filter chips.
 *
 * A tag only appears once a second notice carries it. On a young site that
 * matters: with no threshold the first ten notices fill the chip bar with words
 * that filter down to exactly one result, which reads as a broken filter and
 * teaches people not to touch it.
 */
export async function runTagCloud(
  type?: "LOST" | "FOUND",
): Promise<{ tag: string; count: number }[]> {
  // The type filter is spliced in as literal SQL from a value Prisma has already
  // validated against the enum, because a bind parameter cannot be compared
  // against a casted column without Postgres complaining about its type.
  const rows = await prisma.$queryRaw<{ tag: string; count: number }[]>`
    SELECT
      tag,
      COUNT(*)::int AS count
    FROM listings, UNNEST("tags") AS tag
    WHERE "status" = 'ACTIVE'
      ${type ? Prisma.sql`AND "type" = ${type}::"ListingType"` : Prisma.empty}
    GROUP BY tag
    HAVING COUNT(*) >= ${MIN_TAG_OCCURRENCES}
    ORDER BY count DESC, tag ASC
    LIMIT 24
  `;

  return rows;
}

export async function runListingGeometryQuery(
  id: string,
): Promise<ListingGeometry | null> {  const rows = await prisma.$queryRaw<
    {
      kind: "POINT" | "AREA" | "ROUTE";
      lat: number;
      lng: number;
      radiusM: number | null;
      geo: string | null;
    }[]
  >`
    SELECT
      "locationKind" AS kind,
      lat,
      lng,
      "radiusM",
      CASE WHEN geom IS NULL THEN NULL ELSE ST_AsGeoJSON(geom::geometry) END AS geo
    FROM listings
    WHERE id = ${id}::uuid
  `;

  const row = rows[0];

  if (!row) {
    return null;
  }

  let line: [number, number][] | null = null;

  if (row.geo) {
    const parsed = JSON.parse(row.geo) as {
      type?: string;
      coordinates?: number[][];
    };

    if (parsed.type === "LineString" && Array.isArray(parsed.coordinates)) {
      line = parsed.coordinates.map(
        ([lng, lat]) => [lng, lat] as [number, number],
      );
    }
  }

  return {
    kind: row.kind,
    lat: row.lat,
    lng: row.lng,
    radiusM: row.radiusM,
    line,
  };
}

/**
 * Everything the sitemap needs: only listings a visitor can reach. Resolved
 * listings drop out of the index, and their detail pages are not discoverable,
 * while a shared link still works.
 */
export async function runSitemapListings(
  limit = 5_000,
): Promise<{ id: string; title: string; createdAt: Date }[]> {
  return prisma.listing.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, title: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

/*
 * Cached wrappers. Pages and routes only ever call these.
 */

export const listListings = unstable_cache(
  async (query: ListingQuery): Promise<ListingPage> => runListingQuery(query),
  ["listings"],
  { revalidate: LISTING_REVALIDATE_SECONDS, tags: [LISTINGS_TAG] },
);

export const getPublicListing = unstable_cache(
  async (
    id: string,
    includeResolved = false,
  ): Promise<PublicListing | null> =>
    runPublicListingQuery(id, { includeResolved }),
  ["listing"],
  { revalidate: LISTING_REVALIDATE_SECONDS, tags: [LISTINGS_TAG] },
);

export const countActiveListings = unstable_cache(
  async () => runActiveCounts(),
  ["listing-counts"],
  { revalidate: LISTING_REVALIDATE_SECONDS, tags: [LISTINGS_TAG] },
);

export const listTagCloud = unstable_cache(
  async (type?: "LOST" | "FOUND") => runTagCloud(type),
  ["tag-cloud"],
  { revalidate: LISTING_REVALIDATE_SECONDS, tags: [LISTINGS_TAG] },
);

/**
 * The categories the site has learned, with how many active notices carry each.
 *
 * The same shape and the same caps as the tag cloud, because the two answer the
 * same question, and one of them offering 400 chips while the other offers 12
 * would be a bug rather than a feature. The category is joined rather than read
 * out of the tags array: `categoryId` is already a column with an index on it.
 */
export async function runCategoryCloud(
  type?: "LOST" | "FOUND",
): Promise<{ slug: string; label: string; count: number }[]> {
  const rows = await prisma.$queryRaw<
    { slug: string; label: string; count: number }[]
  >`
    SELECT
      c."slug",
      c."label",
      COUNT(*)::int AS count
    FROM listings l
    JOIN categories c ON c."id" = l."categoryId"
    WHERE l."status" = 'ACTIVE'
      ${type ? Prisma.sql`AND l."type" = ${type}::"ListingType"` : Prisma.empty}
    GROUP BY c."slug", c."label"
    HAVING COUNT(*) >= ${MIN_TAG_OCCURRENCES}
    ORDER BY count DESC, c."label" ASC
    LIMIT 24
  `;

  return rows;
}

export const listCategoryCloud = unstable_cache(
  async (type?: "LOST" | "FOUND") => runCategoryCloud(type),
  ["category-cloud"],
  { revalidate: LISTING_REVALIDATE_SECONDS, tags: [LISTINGS_TAG] },
);

export const getListingGeometry = unstable_cache(
  async (id: string): Promise<ListingGeometry | null> =>
    runListingGeometryQuery(id),
  ["listing-geometry"],
  { revalidate: LISTING_REVALIDATE_SECONDS, tags: [LISTINGS_TAG] },
);

export const getSitemapListings = unstable_cache(
  async (limit?: number) => runSitemapListings(limit),
  ["sitemap-listings"],
  { revalidate: LISTING_REVALIDATE_SECONDS, tags: [LISTINGS_TAG] },
);
