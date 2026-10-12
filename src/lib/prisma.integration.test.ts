import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { encryptContact, createTokenPair } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { listingSearchText } from "@/lib/search";

/**
 * Runs against the dedicated local PostGIS database `zafetest`; see the README
 * for setup and the required opt-in before `bun run test:integration`.
 */

// Santa Fe city center, plus a point roughly 2 km away.
const SANTA_FE = { lat: -31.6333, lng: -60.7000 };
const NEARBY = { lat: -31.6400, lng: -60.6950 };

type Row = { id: string };

const createdIds: string[] = [];

const TEXT = {
  title: "Cartera de cuero marrón",
  description: "La perdi el jueves por la tarde.",
  locationLabel: "Centro, Santa Fe",
};

async function createListing(overrides: {
  id?: string;
  lat?: number;
  lng?: number;
  locationKind?: "POINT" | "AREA" | "ROUTE";
  radiusM?: number | null;
}) {
  const { tokenHash } = createTokenPair();

  const listing = await prisma.listing.create({
    data: {
      type: "LOST",
            ...TEXT,
      searchText: listingSearchText(TEXT),
      locationKind: overrides.locationKind ?? "POINT",
      lat: overrides.lat ?? SANTA_FE.lat,
      lng: overrides.lng ?? SANTA_FE.lng,
      radiusM: overrides.radiusM ?? null,
      contactCiphertext: encryptContact("+54 341 555 0000"),
      photoKey: "2026/10/test.jpg",
      photoUrl: "http://localhost:5433/2026/10/test.jpg",
      deletionTokenHash: tokenHash,
    },
    // Explicit select: contact never leaves the database by accident.
    select: { id: true, lat: true, lng: true, locationKind: true },
  });

  createdIds.push(listing.id);

  return listing;
}

async function attachPoint(id: string, point: { lat: number; lng: number }) {
  await prisma.$executeRaw`
    UPDATE listings
    SET geom = ST_SetSRID(ST_MakePoint(${point.lng}, ${point.lat}), 4326)::geography
    WHERE id = ${id}::uuid
  `;
}

async function idsWithin(meters: number, from: { lat: number; lng: number }) {
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT id FROM listings
    WHERE geom IS NOT NULL
      AND ST_DWithin(
        geom,
        ST_SetSRID(ST_MakePoint(${from.lng}, ${from.lat}), 4326)::geography,
        ${meters}
      )
  `;

  return rows.map((row) => row.id);
}

describe("listings with PostGIS", () => {
  beforeAll(async () => {
    const result = await prisma.$queryRaw<{ version: string }[]>`
      SELECT PostGIS_Version() AS version
    `;

    expect(result[0]?.version).toMatch(/^\d+\.\d+/);
  });

  afterAll(async () => {
    if (createdIds.length > 0) {
      await prisma.listing.deleteMany({ where: { id: { in: createdIds } } });
    }

    await prisma.$disconnect();
  });

  it("stores a listing without touching plaintext contact", async () => {
    const listing = await createListing({});
    const stored = await prisma.listing.findUniqueOrThrow({
      where: { id: listing.id },
      select: { contactCiphertext: true },
    });

    expect(stored.contactCiphertext.startsWith("v1:")).toBe(true);
    expect(stored.contactCiphertext).not.toContain("555");
  });

  it("finds a listing inside a radius", async () => {
    const listing = await createListing({});
    await attachPoint(listing.id, SANTA_FE);

    const ids = await idsWithin(500, SANTA_FE);

    expect(ids).toContain(listing.id);
  });

  it("excludes a listing outside the radius", async () => {
    const listing = await createListing({ lat: NEARBY.lat, lng: NEARBY.lng });
    await attachPoint(listing.id, NEARBY);

    const ids = await idsWithin(50, SANTA_FE);

    expect(ids).not.toContain(listing.id);
  });

  it("finds a listing about 1.5 km away", async () => {
    const listing = await createListing({ lat: NEARBY.lat, lng: NEARBY.lng });
    await attachPoint(listing.id, NEARBY);

    const ids = await idsWithin(2000, SANTA_FE);

    expect(ids).toContain(listing.id);
  });

  it("rejects an area without a radius", async () => {
    await expect(
      createListing({ locationKind: "AREA", radiusM: null }),
    ).rejects.toThrow();
  });

  it("accepts an area with a radius", async () => {
    const listing = await createListing({ locationKind: "AREA", radiusM: 400 });

    expect(listing.locationKind).toBe("AREA");
  });

  it("ignores rows without geometry in geo queries", async () => {
    const listing = await createListing({ lat: SANTA_FE.lat, lng: SANTA_FE.lng });

    const ids = await idsWithin(100, SANTA_FE);

    expect(ids).not.toContain(listing.id);
  });

  it("has a spatial index on the geometry column", async () => {
    const rows = await prisma.$queryRaw<{ indexname: string }[]>`
      SELECT indexname FROM pg_indexes
      WHERE tablename = 'listings' AND indexname = 'listings_geom_gist_idx'
    `;

    expect(rows).toHaveLength(1);
  });

  it("can serve radius queries from the spatial index", async () => {
    // With a handful of rows the planner correctly prefers a sequential scan,
    // so seq scans are disabled for this statement only. If the GIST index
    // cannot serve ST_DWithin, no plan can be built at all and it fails.
    const plan = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL enable_seqscan = off`;

      return tx.$queryRaw<{ "QUERY PLAN": string }[]>`
        EXPLAIN
        SELECT id FROM listings
        WHERE geom IS NOT NULL
          AND ST_DWithin(
            geom,
            ST_SetSRID(ST_MakePoint(${SANTA_FE.lng}, ${SANTA_FE.lat}), 4326)::geography,
            500
          )
      `;
    });

    const text = plan.map((row) => row["QUERY PLAN"]).join("\n");

    expect(text).toContain("listings_geom_gist_idx");
  });
});
