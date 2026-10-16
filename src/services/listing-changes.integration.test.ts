import { afterAll, describe, expect, it, vi } from "vitest";

import { prisma } from "@/lib/prisma";
import { createListing } from "@/services/listings";
import { deleteListing, resolveListing } from "@/services/listing-lifecycle";
import {
  describeListingChangeBatch,
  parseCursor,
  runListingChangesSince,
} from "@/services/notice-stream";
import { createListingSchema } from "@/validations/listing";
import { cursorFromNow } from "@/services/notice-cursor";

const listingIds: string[] = [];
const changeIds: string[] = [];

async function createFixture(type: "LOST" | "FOUND" = "LOST") {
  const result = await createListing(
    createListingSchema.parse({
      type,
      title: "Mochila azul de prueba",
      description: "Mochila azul para probar el ciclo de vida.",
      locationLabel: "Centro de Santa Fe",
      locationKind: "POINT",
      lat: -31.6333,
      lng: -60.7,
      contact: "+54 342 555 0101",
      contactKind: "WHATSAPP",
    }),
  );
  listingIds.push(result.id);
  return result;
}

afterAll(async () => {
  if (listingIds.length > 0) {
    await prisma.listingChange.deleteMany({ where: { listingId: { in: listingIds } } });
    await prisma.listing.deleteMany({ where: { id: { in: listingIds } } });
  }
  if (changeIds.length > 0) {
    await prisma.listingChange.deleteMany({ where: { id: { in: changeIds } } });
  }
  await prisma.$disconnect();
});

describe("listing lifecycle outbox", () => {
  it("does not create a listing when category persistence fails", async () => {
    const persistenceError = new Error("category persistence failed");
    const upsert = vi
      .spyOn(prisma.category, "upsert")
      .mockRejectedValue(persistenceError);
    const createMany = vi
      .spyOn(prisma.category, "createMany")
      .mockRejectedValue(persistenceError);

    try {
      await expect(createFixture()).rejects.toBe(persistenceError);
    } finally {
      upsert.mockRestore();
      createMany.mockRestore();
    }
  });

  it("records creation and each resolution reason without exposing listing data", async () => {
    for (const reason of ["RECOVERED", "GAVE_UP", "UNKNOWN"] as const) {
      const cursor = cursorFromNow();
      const listing = await createFixture();
      expect((await resolveListing(listing.id, "invalid-token", reason)).ok).toBe(false);
      const resolved = await resolveListing(listing.id, listing.token, reason);

      expect(resolved.ok).toBe(true);
      const events = await runListingChangesSince(cursor, "LOST");
      const rows = await prisma.listingChange.findMany({
        where: { listingId: listing.id },
        select: {
          id: true,
          kind: true,
          listingType: true,
          dedupeKey: true,
          occurredAt: true,
        },
      });
      changeIds.push(...rows.map(({ id }) => id));
      const stored = await prisma.listing.findUniqueOrThrow({
        where: { id: listing.id },
        select: { status: true, resolvedReason: true },
      });
      const latestStoredChange = await prisma.listingChange.findFirst({
        where: { listingType: "LOST", occurredAt: { gte: cursor.createdAt } },
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        select: { id: true, kind: true, occurredAt: true },
      });
      const batch = describeListingChangeBatch(events);

      expect(rows.map(({ kind }) => kind)).toEqual(
        expect.arrayContaining(["CREATED", "RESOLVED"]),
      );
      expect(rows).toHaveLength(2);
      expect(stored).toEqual({ status: "RESOLVED", resolvedReason: reason });
      expect(events).toHaveLength(1);
      expect(events).toEqual(latestStoredChange ? [latestStoredChange] : []);
      expect(batch?.count).toBe(1);
      expect(parseCursor(batch?.cursor)).toEqual({
        createdAt: events[0].occurredAt,
        id: events[0].id,
      });
      expect(rows.every(({ listingType }) => listingType === "LOST")).toBe(true);
      expect(events.every((row) => Object.keys(row).sort().join(",") === "id,kind,occurredAt")).toBe(true);
    }
  });

  it("records deletion before removing the listing and filters by tab", async () => {
    const cursor = cursorFromNow();
    const lost = await createFixture("LOST");
    const found = await createFixture("FOUND");

    expect((await deleteListing(lost.id, lost.token)).ok).toBe(true);
    const lostEvents = await runListingChangesSince(cursor, "LOST");
    const foundEvents = await runListingChangesSince(cursor, "FOUND");
    const deletion = await prisma.listingChange.findFirst({
      where: { listingId: lost.id, kind: "DELETED" },
      select: { id: true },
    });
    const deletedListing = await prisma.listing.findUnique({
      where: { id: lost.id },
      select: { id: true },
    });
    if (deletion) changeIds.push(deletion.id);

    expect(lostEvents.map(({ kind }) => kind)).toContain("DELETED");
    expect(foundEvents.some(({ kind }) => kind === "DELETED")).toBe(false);
    expect(foundEvents.map(({ kind }) => kind)).toContain("CREATED");
    expect(deletedListing).toBeNull();
    expect(found.id).not.toBe(lost.id);
  });

  it("materializes an expired active notice once", async () => {
    const cursor = cursorFromNow();
    const listing = await createFixture();
    await prisma.listing.update({
      where: { id: listing.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
      select: { id: true },
    });

    const firstPoll = await runListingChangesSince(cursor, "LOST");
    const secondPoll = await runListingChangesSince(cursor, "LOST");
    const expired = await prisma.listingChange.findMany({
      where: { listingId: listing.id, kind: "EXPIRED" },
      select: { id: true, dedupeKey: true },
    });
    changeIds.push(...expired.map(({ id }) => id));

    expect(expired).toHaveLength(1);
    expect(expired[0].dedupeKey).toBe(`EXPIRED:${listing.id}`);
    expect(firstPoll).toEqual(secondPoll);

    const batch = describeListingChangeBatch(firstPoll);
    const nextPoll = await runListingChangesSince(
      parseCursor(batch?.cursor),
      "LOST",
    );

    expect(batch?.count).toBe(1);
    expect(nextPoll).toEqual([]);
  });
});
