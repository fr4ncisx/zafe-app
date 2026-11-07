import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

import { encryptContact, createTokenPair } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { listingSearchText } from "@/lib/search";
import { readListing, tokenize } from "@/lib/tagger";
import {
  runActiveCounts,
  runAdjacentListingQuery,
  runFeaturedListings,
  runListingGeometryQuery,
  runListingQuery,
  runMyListings,
  runPublicListingQuery,
  getPublicListing,
} from "@/services/listing-queries";
import { revealContact, resolveListing } from "@/services/listing-lifecycle";
import {
  runTagCloud,
  MIN_TAG_OCCURRENCES,
} from "@/services/listing-queries";
import { listingQuerySchema } from "@/validations/listing-query";

/**
 * Runs against the dedicated local PostGIS database `zafetest`; see the README
 * for setup and the required opt-in before `bun run test:integration`.
 */

const SANTA_FE = { lat: -31.6333, lng: -60.7 };
const created: string[] = [];

function uniqueTag(): string {
  const vowels = "aeiou";
  const consonants = "bcdfghjklmnpqrtvwxyz";

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const seed = randomUUID().replaceAll("-", "");
    const candidate = [...seed.slice(0, 9)]
      .map((character, index) => {
        const value = Number.parseInt(character, 16);
        return index % 2 === 0
          ? vowels[value % vowels.length]
          : consonants[value % consonants.length];
      })
      .join("");

    if (tokenize(candidate).length === 1) {
      return candidate;
    }
  }

  throw new Error("Could not generate a valid unique tag for the integration test.");
}

const query = (input: Record<string, unknown>) => listingQuerySchema.parse(input);

async function createListing(input: {
  title: string;
  type?: "LOST" | "FOUND";
  status?: "ACTIVE" | "RESOLVED";
  description?: string;
  locationLabel?: string;
  /** The account that published it. Absent for rows written before accounts. */
  userId?: string;
  untagged?: boolean;
  createdAt?: Date;
  expiresAt?: Date | null;
}) {
  const { tokenHash } = createTokenPair();

  // A description with no content words, so the shared fixture does not decide
// the category of a notice whose own title is what is under test.
  const description = input.description ?? "Sin detalles.";
  const locationLabel = input.locationLabel ?? "Centro, Santa Fe";

  // The tagger runs here the same way the service runs it, so these tests read
  // the rows a visitor would, instead of rows that were filled in by hand.
  const read = input.untagged
    ? { category: null, tags: [] }
    : readListing({ title: input.title, description, locationLabel });

  let categoryId: string | null = null;

  if (read.category) {
    const category = await prisma.category.upsert({
      where: { slug: read.category },
      create: { slug: read.category, label: read.category },
      update: {},
      select: { id: true },
    });

    categoryId = category.id;
  }

  const listing = await prisma.listing.create({
    data: {
      type: input.type ?? "LOST",
      status: input.status ?? "ACTIVE",
      // Checked input, like the service: the generated client has no scalar
      // foreign key on create.
      category: categoryId ? { connect: { id: categoryId } } : undefined,
      tags: read.tags,
      title: input.title,
      description,
      locationLabel,
      // Written here the same way the service writes it, because the search
      // reads this column and not the original three.
      searchText: listingSearchText({
        title: input.title,
        description,
        locationLabel,
        tags: read.tags,
      }),
      locationKind: "POINT",
      lat: SANTA_FE.lat,
      lng: SANTA_FE.lng,
      contactCiphertext: encryptContact("+54 341 555 0000"),
      userId: input.userId ?? null,
      createdAt: input.createdAt,
      expiresAt: input.expiresAt,
      photoKey: "2026/10/test.jpg",
      photoUrl: "http://localhost/2026/10/test.jpg",
      deletionTokenHash: tokenHash,
    },
    select: { id: true },
  });

  created.push(listing.id);

  await prisma.$executeRaw`
    UPDATE listings
    SET geom = ST_SetSRID(ST_MakePoint(${SANTA_FE.lng}, ${SANTA_FE.lat}), 4326)::geography
    WHERE id = ${listing.id}::uuid
  `;

  return listing;
}

describe("listing queries", () => {
  beforeAll(async () => {
    const result = await prisma.$queryRaw<{ version: string }[]>`
      SELECT PostGIS_Version() AS version
    `;

    expect(result[0]?.version).toMatch(/^\d+\.\d+/);
  });

  afterAll(async () => {
    if (created.length > 0) {
      await prisma.listing.deleteMany({ where: { id: { in: created } } });
    }

    await prisma.$disconnect();
  });

  async function seed(input: Parameters<typeof createListing>[0]) {
    const listing = await createListing(input);

    return listing;
  }

  it("never returns contact data", async () => {
    const listing = await seed({ title: "Cartera sin contacto" });

    const page = await runListingQuery(query({ q: "cartera sin contacto" }));

    expect(page.items).toHaveLength(1);

    const serialized = JSON.stringify(page.items);

    expect(serialized).not.toContain("contactCiphertext");
    expect(serialized).not.toContain("deletionTokenHash");
    expect(serialized).not.toContain("555 0000");
    expect(Object.keys(page.items[0])).not.toContain("photoKey");
    expect(page.items[0].id).toBe(listing.id);
  });

  it("filters by type", async () => {
    const lostFixture = await seed({ title: "Filtro perdido", type: "LOST" });
    const foundFixture = await seed({ title: "Filtro encontrado", type: "FOUND" });

    const lost = await runListingQuery(query({ type: "LOST", limit: 50 }));
    const found = await runListingQuery(query({ type: "FOUND", limit: 50 }));

    expect(lost.items.map((item) => item.id)).toContain(lostFixture.id);
    expect(found.items.map((item) => item.id)).toContain(foundFixture.id);
    expect(lost.items.every((item) => item.type === "LOST")).toBe(true);
    expect(found.items.every((item) => item.type === "FOUND")).toBe(true);
    expect(lost.items.some((item) => item.title === "Filtro encontrado")).toBe(
      false,
    );
  });

  it("filters by the category the tagger read", async () => {
    const bike = await seed({ title: "Bici robada", description: "La robaron." });
    await seed({ title: "Gato perdido", description: "Se escapó." });

    const bikes = await runListingQuery(query({ category: "bici", limit: 50 }));

    expect(bikes.items.map((item) => item.id)).toContain(bike.id);
    expect(bikes.items.every((item) => item.category?.slug === "bici")).toBe(true);
  });

  it("filters by tag, and a notice with no tag matches nothing", async () => {
    const tagged = await seed({
      title: "Cartera roja perdida",
      description: "Una cartera roja.",
    });
    await seed({ title: "Perro perdido", description: "Está sin correa." });

    const red = await runListingQuery(query({ tags: "roja", limit: 50 }));

    expect(red.items.map((item) => item.id)).toEqual([tagged.id]);

    const nothing = await runListingQuery(query({ tags: "termometro", limit: 50 }));

    expect(nothing.items).toHaveLength(0);
  });

  it("never sends the category id or the searchable copy to the client", async () => {
    await seed({ title: "Cartera en la terminal", description: "Roja." });
    const page = await runListingQuery(query({ q: "cartera" }));

    expect(page.items[0]?.category).toHaveProperty("slug", "cartera");
    expect(JSON.stringify(page.items)).not.toContain("categoryId");
    expect(JSON.stringify(page.items)).not.toContain("searchText");
  });

  it("leaves the category empty when the text does not say what it is", async () => {
    await seed({ title: "Aviso", description: "Sin detalles.", untagged: true });

    const page = await runListingQuery(query({ q: "aviso" }));

    expect(page.items[0]?.category).toBeNull();
    expect(page.items[0]?.tags).toEqual([]);
  });

  it("orders newest first by default and oldest first when asked", async () => {
    await seed({ title: "Marcador de orden uno" });
    await seed({ title: "Marcador de orden dos" });
    await seed({ title: "Marcador de orden tres" });

    const recent = await runListingQuery(
      query({ q: "marcador de orden", limit: 50 }),
    );
    const oldest = await runListingQuery(
      query({ q: "marcador de orden", order: "oldest", limit: 50 }),
    );

    expect(recent.items.map((item) => item.title)).toEqual([
      "Marcador de orden tres",
      "Marcador de orden dos",
      "Marcador de orden uno",
    ]);
    expect(oldest.items.map((item) => item.title)).toEqual(
      recent.items.map((item) => item.title).reverse(),
    );
  });

  it("does not lose a notice between pages when two share a timestamp", async () => {
    // Same millisecond for both, which is what a double submit produces. Without a
    // tie breaker the database is free to return them in a different order on
    // each query and the second page misses one.
    const shared = new Date("2026-01-01T12:00:00.000Z");
    const first = await seed({ title: "Empate uno" });
    const second = await seed({ title: "Empate dos" });

    await prisma.listing.updateMany({
      where: { id: { in: [first.id, second.id] } },
      data: { createdAt: shared },
    });

    const page1 = await runListingQuery(
      query({ q: "empate", order: "oldest", page: 1, limit: 1 }),
    );
    const page2 = await runListingQuery(
      query({ q: "empate", order: "oldest", page: 2, limit: 1 }),
    );

    expect(new Set([page1.items[0]?.id, page2.items[0]?.id]).size).toBe(2);
  });

  it("offers a tag as a chip only once a second notice carries it", async () => {
    // The first word is the category; the unique second word is the tag.
    const tag = uniqueTag();
    await seed({ title: `Mochila ${tag}`, description: "Sin nada." });

    const once = await runTagCloud();

    expect(once.some((row) => row.tag === tag)).toBe(false);

    await seed({ title: `Cartera ${tag}`, description: "Sin nada." });

    const twice = await runTagCloud();

    expect(twice.find((row) => row.tag === tag)?.count).toBe(MIN_TAG_OCCURRENCES);
  });

  it("counts each tab on its own, so one tab does not lift the other over the threshold", async () => {
    const tag = uniqueTag();
    await seed({ title: `Extintor ${tag}`, description: "Sin nada." });
    await seed({ title: `Extintor ${tag}`, description: "Sin nada." });
    await seed({
      title: `Extintor ${tag}`,
      description: "Sin nada.",
      type: "FOUND",
    });

    const lost = await runTagCloud("LOST");
    const found = await runTagCloud("FOUND");
    const all = await runTagCloud();

    expect(lost.find((row) => row.tag === tag)?.count).toBe(2);
    // One found notice is not enough on its own, even though three carry the tag.
    expect(found.some((row) => row.tag === tag)).toBe(false);
    expect(all.find((row) => row.tag === tag)?.count).toBe(3);
  });

  it("searches the title, the description and the location", async () => {
    await seed({
      title: "Zapatilla nueva",
      description: "La perdi cerca del puente.",
      locationLabel: "Barrio Sur",
    });

    const byTitle = await runListingQuery(query({ q: "zapatilla" }));
    const byDescription = await runListingQuery(query({ q: "puente" }));
    const byLocation = await runListingQuery(query({ q: "barrio sur" }));

    expect(byTitle.total).toBeGreaterThan(0);
    expect(byDescription.total).toBeGreaterThan(0);
    expect(byLocation.total).toBeGreaterThan(0);
  });

  it("finds a notice typed without the accents", async () => {
    const listing = await seed({
      title: "Cámara fotográfica",
      description: "Se perdió en el recorrido.",
    });

    const withoutAccent = await runListingQuery(query({ q: "camara" }));
    const withAccent = await runListingQuery(query({ q: "cámara" }));
    const uppercase = await runListingQuery(query({ q: "CAMARA" }));

    expect(withoutAccent.items.map((item) => item.id)).toContain(listing.id);
    expect(withAccent.items.map((item) => item.id)).toContain(listing.id);
    expect(uppercase.items.map((item) => item.id)).toContain(listing.id);
  });

  it("matches every word of a phrase, in any order", async () => {
    const listing = await seed({
      title: "Gato naranja con collar verde",
      description: "Responde al nombre Miel.",
    });

    const forwards = await runListingQuery(query({ q: "gato naranja" }));
    const backwards = await runListingQuery(query({ q: "naranja gato" }));
    const threeWords = await runListingQuery(query({ q: "collar gato verde" }));

    expect(forwards.items.map((item) => item.id)).toContain(listing.id);
    expect(backwards.items.map((item) => item.id)).toContain(listing.id);
    expect(threeWords.items.map((item) => item.id)).toContain(listing.id);
  });

  it("needs every word to be there", async () => {
    const listing = await seed({
      title: "Gato naranja con collar verde",
      description: "Responde al nombre Miel.",
    });

    const missing = await runListingQuery(query({ q: "gato unicornio" }));

    expect(missing.items.map((item) => item.id)).not.toContain(listing.id);
  });

  it("never returns the searchable copy to the client", async () => {
    await seed({ title: "Secreto de búsqueda" });

    const page = await runListingQuery(query({ q: "secreto" }));

    expect(page.items).toHaveLength(1);
    expect(Object.keys(page.items[0])).not.toContain("searchText");
    expect(JSON.stringify(page.items)).not.toContain("descripcion de prueba");
  });

  it("ignores sql wildcards in the search term", async () => {
    const all = await runListingQuery(query({ limit: 50 }));
    const wildcard = await runListingQuery(query({ q: "%", limit: 50 }));

    expect(wildcard.total).toBe(all.total);
  });

  it("filters a valid date range without including listings outside it", async () => {
    const marker = randomUUID().replaceAll("-", "");
    const expiry = new Date("2099-01-01T00:00:00.000Z");

    const before = await seed({
      title: `Rango ${marker} anterior`,
      createdAt: new Date("2019-12-31T00:00:00.000Z"),
      expiresAt: expiry,
    });
    const inside = await seed({
      title: `Rango ${marker} dentro`,
      createdAt: new Date("2020-06-15T00:00:00.000Z"),
      expiresAt: expiry,
    });
    const after = await seed({
      title: `Rango ${marker} posterior`,
      createdAt: new Date("2021-01-01T00:00:00.000Z"),
      expiresAt: expiry,
    });

    const page = await runListingQuery(
      query({
        q: marker,
        from: "2020-01-01",
        to: "2020-12-31",
        limit: 50,
      }),
    );

    expect(page.items.map((item) => item.id)).toEqual([inside.id]);
    expect(page.items.map((item) => item.id)).not.toContain(before.id);
    expect(page.items.map((item) => item.id)).not.toContain(after.id);
    expect(page.total).toBe(1);
  });

  it("paginates newest first", async () => {
    const marker = randomUUID().replaceAll("-", "");
    const first = await seed({
      title: `Orden ${marker} primero`,
      createdAt: new Date("2035-01-01T00:00:00.000Z"),
      expiresAt: new Date("2099-01-01T00:00:00.000Z"),
    });
    const second = await seed({
      title: `Orden ${marker} segundo`,
      createdAt: new Date("2035-01-01T00:00:01.000Z"),
      expiresAt: new Date("2099-01-01T00:00:00.000Z"),
    });

    const pageOne = await runListingQuery(
      query({ q: marker, limit: 1, page: 1 }),
    );
    const pageTwo = await runListingQuery(
      query({ q: marker, limit: 1, page: 2 }),
    );

    expect(pageOne.items.map(({ id }) => id)).toEqual([second.id]);
    expect(pageTwo.items.map(({ id }) => id)).toEqual([first.id]);
    expect(pageOne.total).toBe(2);
    expect(pageOne.totalPages).toBe(2);
    expect(pageTwo.total).toBe(2);
  });

  it("hides resolved listings unless they are asked for", async () => {
    const listing = await seed({ title: "Resuelto oculto", status: "RESOLVED" });

    const publicPage = await runListingQuery(query({ limit: 50 }));
    const withResolved = await runListingQuery(
      query({ limit: 50, includeResolved: true }),
    );

    expect(
      publicPage.items.some((item) => item.id === listing.id),
    ).toBe(false);
    expect(
      withResolved.items.some((item) => item.id === listing.id),
    ).toBe(true);
  });

  it("reads a single listing by id", async () => {
    const listing = await seed({ title: "Detalle lectura" });

    const found = await runPublicListingQuery(listing.id);

    expect(found?.title).toBe("Detalle lectura");
    expect(await runPublicListingQuery("00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  it("does not reuse public detail data after the notice is deleted", async () => {
    const listing = await seed({ title: "Detalle eliminado después de leerlo" });
    expect((await getPublicListing(listing.id, { includeResolved: true }))?.id).toBe(listing.id);
    await prisma.listing.delete({ where: { id: listing.id } });
    expect(await getPublicListing(listing.id, { includeResolved: true })).toBeNull();
  });

  it("only includes a resolved detail when explicitly requested", async () => {
    const listing = await seed({ title: "Detalle resuelto con opciones explícitas" });
    await prisma.listing.update({ where: { id: listing.id }, data: { status: "RESOLVED" } });
    expect(await getPublicListing(listing.id, { includeResolved: false })).toBeNull();
    expect((await getPublicListing(listing.id, { includeResolved: true }))?.id).toBe(listing.id);
  });

  it("preserves a title that ends in eight hexadecimal characters", async () => {
    const title = "Llave con llavero 38fd07cf";
    const listing = await seed({ title });

    const found = await runPublicListingQuery(listing.id);

    expect(found?.title).toBe(title);
  });

  it("reads the geometry of a listing", async () => {
    const listing = await seed({ title: "Geometria punto" });

    const geometry = await runListingGeometryQuery(listing.id);

    expect(geometry?.kind).toBe("POINT");
    expect(geometry?.lat).toBeCloseTo(SANTA_FE.lat, 4);
    expect(geometry?.lng).toBeCloseTo(SANTA_FE.lng, 4);
    expect(geometry?.line).toBeNull();
  });

  it("reads a drawn route as a linestring", async () => {
    const { tokenHash } = createTokenPair();

    const listing = await prisma.listing.create({
      data: {
        type: "LOST",
                title: "Perdido en la linea",
        description: "Se me cayó en el colectivo de la línea 1.",
        locationLabel: "Línea 1",
        searchText: listingSearchText({
          title: "Perdido en la linea",
          description: "Se me cayó en el colectivo de la línea 1.",
          locationLabel: "Línea 1",
        }),
        locationKind: "ROUTE",
        lat: -31.64,
        lng: -60.72,
        contactCiphertext: encryptContact("+54 341 555 0000"),
        photoKey: "2026/10/test.jpg",
        photoUrl: "http://localhost/2026/10/test.jpg",
        deletionTokenHash: tokenHash,
      },
      select: { id: true },
    });

    created.push(listing.id);

    await prisma.$executeRaw`
      UPDATE listings
      SET geom = ST_GeogFromText(
        'SRID=4326;LINESTRING(-60.72 -31.64, -60.74 -31.645, -60.76 -31.65)'
      )
      WHERE id = ${listing.id}::uuid
    `;

    const geometry = await runListingGeometryQuery(listing.id);

    expect(geometry?.kind).toBe("ROUTE");
    expect(geometry?.line).toHaveLength(3);
    expect(geometry?.line?.[0]).toEqual([-60.72, -31.64]);
  });

  it("counts active listings by type", async () => {
    const before = await runActiveCounts();

    await seed({
      title: "Conteo de activos perdido",
      type: "LOST",
      expiresAt: new Date("2099-01-01T00:00:00.000Z"),
    });
    await seed({
      title: "Conteo de activos encontrado",
      type: "FOUND",
      expiresAt: new Date("2099-01-01T00:00:00.000Z"),
    });

    const after = await runActiveCounts();

    expect(after).toEqual({
      lost: before.lost + 1,
      found: before.found + 1,
      total: before.total + 2,
    });
  });

  describe("my listings", () => {
    /*
      A notice belongs to the account that published it, and to nobody else.
      The private link still manages a notice from any browser, but an account
      that cannot see its own notices is an account for nothing, so this query
      is what the "Mis avisos" page reads. Rows written before accounts existed
      carry no owner and appear in no one's list.
    */
    it("shows each account only the notices it published", async () => {
      const mine = await seed({
        title: "Aviso mio para la prueba",
        userId: "11111111-1111-4111-8111-111111111111",
      });
      const theirs = await seed({
        title: "Aviso ajeno para la prueba",
        userId: "22222222-2222-4222-8222-222222222222",
      });
      const orphan = await seed({ title: "Aviso sin duenio para la prueba" });

      const seen = await runMyListings("11111111-1111-4111-8111-111111111111");
      const ids = seen.map((listing) => listing.id);

      expect(ids).toContain(mine.id);
      expect(ids).not.toContain(theirs.id);
      expect(ids).not.toContain(orphan.id);

      // The page is a list, not a leak: no contact and no token travel with it.
      expect(JSON.stringify(seen)).not.toContain("contactCiphertext");
      expect(JSON.stringify(seen)).not.toContain("deletionTokenHash");
    });

    it("returns nothing for an account that published nothing", async () => {
      const seen = await runMyListings("33333333-3333-4333-8333-333333333333");

      expect(seen).toEqual([]);
    });
  });

  describe("lifecycle", () => {
    it("reveals the contact to a visitor", async () => {
      const listing = await seed({ title: "Contacto revelable" });

      const result = await revealContact(listing.id);

      expect(result).toEqual({ ok: true, contact: "+54 341 555 0000", contactKind: null });
    });

    it("does not reveal the contact of an unknown listing", async () => {
      const result = await revealContact("00000000-0000-4000-8000-000000000000");

      expect(result).toEqual({ ok: false, reason: "not-found" });
    });

    it("resolves a listing with the right token", async () => {
      const { token, tokenHash } = createTokenPair();

      const listing = await prisma.listing.create({
        data: {
          type: "FOUND",
                    title: "Para resolver",
          description: "Ya apareció, hay que marcarlo.",
          locationLabel: "Centro, Santa Fe",
          searchText: listingSearchText({
            title: "Para resolver",
            description: "Ya apareció, hay que marcarlo.",
            locationLabel: "Centro, Santa Fe",
          }),
          locationKind: "POINT",
          lat: SANTA_FE.lat,
          lng: SANTA_FE.lng,
          contactCiphertext: encryptContact("+54 341 555 0000"),
          photoKey: "2026/10/test.jpg",
          photoUrl: "http://localhost/2026/10/test.jpg",
          deletionTokenHash: tokenHash,
        },
        select: { id: true },
      });

      created.push(listing.id);

      const result = await resolveListing(listing.id, token);

      expect(result.ok).toBe(true);

      const stored = await prisma.listing.findUniqueOrThrow({
        where: { id: listing.id },
        select: { status: true, resolvedAt: true },
      });

      expect(stored.status).toBe("RESOLVED");
      expect(stored.resolvedAt).toBeInstanceOf(Date);
    });

    it("refuses a wrong token", async () => {
      const listing = await seed({ title: "Token incorrecto" });

      expect(await resolveListing(listing.id, "a".repeat(43))).toEqual({
        ok: false,
        reason: "invalid-token",
      });
      expect(await resolveListing(listing.id, null)).toEqual({
        ok: false,
        reason: "invalid-token",
      });
    });

    it("reports a missing listing as not found", async () => {
      expect(
        await resolveListing("00000000-0000-4000-8000-000000000000", "a".repeat(43)),
      ).toEqual({ ok: false, reason: "not-found" });
    });
  });

  describe("runAdjacentListingQuery", () => {
    it("returns immediate predecessor and successor in feed order", async () => {
      const baseTime = new Date("2026-10-01T12:00:00.000Z");
      await seed({
        title: "Aviso uno más viejo",
        type: "LOST",
        createdAt: new Date(baseTime.getTime() - 20000),
      });
      await seed({
        title: "Aviso dos intermedio viejo",
        type: "LOST",
        createdAt: new Date(baseTime.getTime() - 10000),
      });
      const current = await seed({
        title: "Aviso tres actual",
        type: "LOST",
        createdAt: baseTime,
      });
      await seed({
        title: "Aviso cuatro intermedio nuevo",
        type: "LOST",
        createdAt: new Date(baseTime.getTime() + 10000),
      });
      await seed({
        title: "Aviso cinco más nuevo",
        type: "LOST",
        createdAt: new Date(baseTime.getTime() + 20000),
      });

      const currentRow = await prisma.listing.findUniqueOrThrow({
        where: { id: current.id },
        select: { id: true, type: true, createdAt: true },
      });

      const adjacent = await runAdjacentListingQuery({
        id: currentRow.id,
        type: currentRow.type,
        createdAt: currentRow.createdAt.toISOString(),
      });

      expect(adjacent.next?.title).toBe("Aviso dos intermedio viejo");
      expect(adjacent.previous?.title).toBe("Aviso cuatro intermedio nuevo");
    });

    it("ignores expired listings and different types", async () => {
      const baseTime = new Date("1990-01-01T00:00:00.000Z");
      await seed({
        title: "Aviso expirado anterior",
        type: "LOST",
        createdAt: new Date(baseTime.getTime() + 10000),
        expiresAt: new Date(Date.now() - 10000),
      });
      await seed({
        title: "Aviso encontrado no coincide",
        type: "FOUND",
        createdAt: new Date(baseTime.getTime() + 10000),
      });
      await seed({
        title: "Aviso anterior válido",
        type: "LOST",
        createdAt: new Date(baseTime.getTime() + 20000),
      });
      const current = await seed({
        title: "Aviso actual",
        type: "LOST",
        createdAt: baseTime,
      });

      const currentRow = await prisma.listing.findUniqueOrThrow({
        where: { id: current.id },
        select: { id: true, type: true, createdAt: true },
      });

      const adjacent = await runAdjacentListingQuery({
        id: currentRow.id,
        type: currentRow.type,
        createdAt: currentRow.createdAt.toISOString(),
      });

      expect(adjacent.previous?.title).toBe("Aviso anterior válido");
      expect(adjacent.next).toBeNull();
    });
  });

  describe("runFeaturedListings", () => {
    it("orders by total interactions DESC then createdAt DESC", async () => {
      const olderHighInteraction = await seed({
        title: "Perro caniche perdido",
        type: "LOST",
      });
      await prisma.listing.update({
        where: { id: olderHighInteraction.id },
        data: { viewCount: 15, shareCount: 5, revealCount: 2 },
      });

      const newerLowInteraction = await seed({
        title: "Bicicleta rodado 29 encontrada",
        type: "FOUND",
      });
      await prisma.listing.update({
        where: { id: newerLowInteraction.id },
        data: { viewCount: 2, shareCount: 1, revealCount: 0 },
      });

      const newestNoInteraction = await seed({
        title: "Mochila negra perdida",
        type: "LOST",
      });

      const withoutPhoto = await seed({
        title: "Billetera sin foto",
        type: "LOST",
      });
      await prisma.listing.update({
        where: { id: withoutPhoto.id },
        data: { photoUrl: null, viewCount: 100 },
      });

      const featured = await runFeaturedListings(100);
      const ids = featured.map((item) => item.id);

      expect(ids).not.toContain(withoutPhoto.id);
      expect(ids.indexOf(olderHighInteraction.id)).toBeLessThan(
        ids.indexOf(newerLowInteraction.id),
      );
      expect(ids.indexOf(newerLowInteraction.id)).toBeLessThan(
        ids.indexOf(newestNoInteraction.id),
      );
    });
  });
});

