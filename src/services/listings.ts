import "server-only";

import { sanitizeContact } from "@/lib/contact";
import { createTokenPair, encryptContact } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { listingSearchText } from "@/lib/search";
import { listingPath } from "@/lib/slug";
import { publicPhotoUrl } from "@/lib/storage";
import { readListing } from "@/lib/tagger";
import type { CreateListingInput } from "@/validations/listing";

/** "llave" reads as "Llave" when it becomes a chip. */
function capitalize(term: string): string {
  return term.charAt(0).toUpperCase() + term.slice(1);
}

export type CreatedListing = {
  id: string;
  path: string;
  /** Shown exactly once. Never stored, never sent to a server again. */
  token: string;
  /** Null when the notice carries no picture. */
  photoUrl: string | null;
};

/**
 * Builds the WKT for the geometry. Values already passed Zod as finite
 * numbers inside the Santa Fe box, and `toFixed` removes any chance of
 * surprising characters reaching the statement.
 */
function toWkt(input: CreateListingInput): string {
  const point = (lat: number, lng: number) => `${lng.toFixed(6)} ${lat.toFixed(6)}`;

  if (input.locationKind === "ROUTE" && input.line && input.line.length >= 2) {
    const coordinates = input.line.map(([lng, lat]) => point(lat, lng)).join(", ");

    return `SRID=4326;LINESTRING(${coordinates})`;
  }

  return `SRID=4326;POINT(${point(input.lat, input.lng)})`;
}

/**
 * Creates a listing and its geometry in one transaction.
 *
 * `lat` and `lng` are recomputed from the geometry by the database, so the
 * cheap centroid columns can never drift away from the authoritative shape.
 */
export async function createListing(
  input: CreateListingInput,
  owner?: { userId: string },
): Promise<CreatedListing> {
  const { token, tokenHash } = createTokenPair();
  // No picture is a real notice, so the url is null rather than a url to nothing.
  const photoUrl = input.photoKey ? publicPhotoUrl(input.photoKey) : null;

  const read = readListing(input);

  let categoryId: string | null = null;

  if (read.category) {
    try {
      const category = await prisma.category.upsert({
        where: { slug: read.category },
        create: { slug: read.category, label: capitalize(read.category) },
        update: {},
        select: { id: true },
      });

      categoryId = category.id;
    } catch {
      const existing = await prisma.category.findUnique({
        where: { slug: read.category },
        select: { id: true },
      });

      if (existing) {
        categoryId = existing.id;
      }
    }
  }

  const listing = await prisma.$transaction(async (tx) => {
    const created = await tx.listing.create({
      data: {
        type: input.type,
        // The generated client validates `create` against the checked input,
        // which has no scalar foreign key: the relation is connected, not set.
        // (A `prisma generate` during a production build taught us this by
        // breaking every notice that carried a category.)
        category: categoryId ? { connect: { id: categoryId } } : undefined,
        tags: read.tags,
        title: input.title,
        description: input.description,
        locationLabel: input.locationLabel,
        // Folded once here so the search can compare folded terms later. The
        // tags go in too, so a tag is also something you can search for.
        searchText: listingSearchText({ ...input, tags: read.tags }),
        locationKind: input.locationKind,
        lat: input.lat,
        lng: input.lng,
        radiusM: input.radiusM ?? null,
        contactCiphertext: encryptContact(sanitizeContact(input.contactKind, input.contact)),
        // Not personal data: this says which shape the ciphertext is, so the
        // interface knows whether to open WhatsApp, Instagram or a mail client.
        contactKind: input.contactKind,
        photoKey: input.photoKey,
        photoUrl,
        deletionTokenHash: tokenHash,
        userId: owner?.userId ?? null,
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      },
      // Explicit select. Contact ciphertext is not needed past this point.
      select: { id: true, title: true },
    });

    await tx.listingChange.create({
      data: {
        listingId: created.id,
        listingType: input.type,
        kind: "CREATED",
      },
      select: { id: true },
    });

    if (input.locationKind === "AREA" && input.radiusM !== undefined) {
      await tx.$executeRaw`
        UPDATE listings
        SET geom = ST_Buffer(
              ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography,
              ${input.radiusM}
            )
        WHERE id = ${created.id}::uuid
      `;
    } else {
      await tx.$executeRaw`
        UPDATE listings
        SET geom = ST_GeogFromText(${toWkt(input)})
        WHERE id = ${created.id}::uuid
      `;
    }

    await tx.$executeRaw`
      UPDATE listings
      SET lat = ST_Y(ST_Centroid(geom::geometry)),
          lng = ST_X(ST_Centroid(geom::geometry))
      WHERE id = ${created.id}::uuid
        AND geom IS NOT NULL
    `;

    return created;
  });

  return {
    id: listing.id,
    path: listingPath(listing.id, listing.title),
    token,
    photoUrl,
  };
}
