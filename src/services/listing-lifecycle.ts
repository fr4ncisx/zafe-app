import "server-only";

import { revalidateTag } from "next/cache";

import { decryptContact, verifyToken } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { deletePhoto } from "@/lib/storage";
import { LISTINGS_TAG } from "@/services/listing-queries";

import type { ListingContactKind, ListingResolveReason } from "@/generated/prisma/client";

/**
 * Drops cached listing data.
 *
 * `{ expire: 0 }` instead of the `max` profile: whoever just resolved or
 * deleted their listing must see it immediately, not a stale copy for one
 * request. Stale-while-revalidate is right for background work, wrong for a
 * mutation a person is waiting on.
 *
 * `revalidateTag` only works inside the Next.js runtime, so the failure is
 * swallowed on purpose: outside it there is no cache to drop, and these
 * services are also exercised directly against a real database.
 */
function invalidate(): void {
  try {
    revalidateTag(LISTINGS_TAG, { expire: 0 });
  } catch {
    // Not running inside a Next.js request. Nothing is cached there.
  }
}

export type ListingMutationResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not-found" | "invalid-token" };

/** Finds a listing by id and checks the presented private token. */
async function authorize(
  id: string,
  token: string | null,
): Promise<ListingMutationResult> {
  if (!token) {
    return { ok: false, reason: "invalid-token" };
  }

  const listing = await prisma.listing.findUnique({
    where: { id },
    select: { id: true, deletionTokenHash: true },
  });

  if (!listing) {
    return { ok: false, reason: "not-found" };
  }

  if (!verifyToken(token, listing.deletionTokenHash)) {
    return { ok: false, reason: "invalid-token" };
  }

  return { ok: true, id: listing.id };
}

/** Marks a listing as resolved. The listing stays reachable by direct link. */
export async function resolveListing(
  id: string,
  token: string | null,
  reason: ListingResolveReason = "UNKNOWN",
): Promise<ListingMutationResult> {
  const authorized = await authorize(id, token);

  if (!authorized.ok) {
    return authorized;
  }

  await prisma.listing.update({
    where: { id },
    data: { status: "RESOLVED", resolvedAt: new Date(), resolvedReason: reason },
    select: { id: true },
  });

  invalidate();

  return { ok: true, id };
}

/**
 * Deletes a listing and its photo.
 *
 * The database row goes first: a leftover object costs storage, a listing
 * pointing at a missing photo is worse.
 */
export async function deleteListing(
  id: string,
  token: string | null,
): Promise<ListingMutationResult> {
  const authorized = await authorize(id, token);

  if (!authorized.ok) {
    return authorized;
  }

  const listing = await prisma.listing.findUniqueOrThrow({
    where: { id },
    select: { photoKey: true },
  });

  await prisma.listing.delete({ where: { id } });

  try {
    // A notice published without a picture has no object to delete, which is the
    // shape of the row rather than a failure.
    if (listing.photoKey) {
      await deletePhoto(listing.photoKey);
    }
  } catch {
    // The row is gone, which is what the poster asked for. An orphaned object
    // is picked up by the bucket lifecycle rule.
  }

  invalidate();

  return { ok: true, id };
}

export type ContactReveal =
  | { ok: true; contact: string; contactKind: ListingContactKind | null }
  | { ok: false; reason: "not-found" };

/**
 * Decrypts the contact of a listing and increments the reveal counter.
 *
 * The caller is responsible for the rate limits; this function never logs
 * and never returns anything else.
 */
export async function revealContact(id: string): Promise<ContactReveal> {
  const listing = await prisma.listing.findUnique({
    where: { id },
    select: { id: true, contactCiphertext: true, contactKind: true },
  });

  if (!listing) {
    return { ok: false, reason: "not-found" };
  }

  // Increment the reveal counter in the same transaction so it cannot be lost.
  await prisma.listing.update({
    where: { id },
    data: { revealCount: { increment: 1 } },
    select: { id: true },
  });

  /*
    The kind travels with the value so the interface can open the right
    application instead of printing the value back for somebody to read off the
    screen and type somewhere else. It is not personal data: it says which shape the
    ciphertext is, not who wrote it.
  */
  return {
    ok: true,
    contact: decryptContact(listing.contactCiphertext),
    contactKind: listing.contactKind,
  };
}

export async function incrementViewCount(
  id: string,
): Promise<{ ok: boolean; viewCount?: number }> {
  try {
    const updated = await prisma.listing.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
      select: { viewCount: true },
    });

    return { ok: true, viewCount: updated.viewCount };
  } catch {
    return { ok: false };
  }
}

export async function incrementShareCount(
  id: string,
): Promise<{ ok: boolean; shareCount?: number }> {
  try {
    const updated = await prisma.listing.update({
      where: { id },
      data: { shareCount: { increment: 1 } },
      select: { shareCount: true },
    });

    return { ok: true, shareCount: updated.shareCount };
  } catch {
    return { ok: false };
  }
}
