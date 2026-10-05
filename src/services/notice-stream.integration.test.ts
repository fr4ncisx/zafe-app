import "dotenv/config";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTokenPair, encryptContact } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import {
  describeBatch,
  encodeCursor,
  parseCursor,
  runNewNoticesSince,
} from "@/services/notice-stream";

/**
 * The live updates query, against a real PostGIS database.
 *
 * What cannot be pinned without one: that two avisos published in the same
 * millisecond are both delivered and neither is delivered twice. That is the whole
 * reason the cursor is a pair instead of a timestamp, and a timestamp cursor would
 * pass every other test here.
 */
const created: string[] = [];

/**
 * A base far in the future, so a range read from it can only see the rows this
 * file creates. The other integration suite shares this database and publishes
 * rows with the current timestamp, and asserting on a length would mean asserting
 * on whatever it happened to leave behind.
 */
const BASE = new Date("2030-01-01T00:00:00.000Z");

async function publish(input: { title: string; type?: "LOST" | "FOUND"; createdAt?: Date }) {
  const { tokenHash } = createTokenPair();
  const at = input.createdAt ?? new Date();

  const listing = await prisma.listing.create({
    data: {
      type: input.type ?? "LOST",
      status: "ACTIVE",
      title: input.title,
      description: "Descripción de prueba para la integración.",
      locationLabel: "Centro, Santa Fe",
      searchText: "descripcion de prueba para la integracion centro santa fe",
      locationKind: "POINT",
      lat: -31.6333,
      lng: -60.7,
      contactCiphertext: encryptContact("WhatsApp 341 555 0000"),
      photoKey: "2026/10/stream-fixture.jpg",
      photoUrl: "http://127.0.0.1:4568/ojeteapp-local/2026/10/stream-fixture.jpg",
      deletionTokenHash: tokenHash,
      createdAt: at,
      updatedAt: at,
    },
    select: { id: true, createdAt: true },
  });

  created.push(listing.id);

  return listing;
}

beforeAll(async () => {
  // Nothing to prepare: the rows are created per test and removed after all of
  // them, so one failing test cannot leave the next one reading stale rows.
});

afterAll(async () => {
  if (created.length > 0) {
    await prisma.listing.deleteMany({ where: { id: { in: created } } });
  }

  await prisma.$disconnect();
});

describe("runNewNoticesSince", () => {
  it("returns nothing for a first connection, so a visitor is not replayed the table", async () => {
    await publish({ title: "Anterior al cursor", createdAt: BASE });

    expect(await runNewNoticesSince(null)).toEqual([]);
  });

  it("delivers what came after the cursor and nothing before it", async () => {
    const at = BASE.getTime() + 30_000;
    const first = await publish({ title: "Antes del cursor", createdAt: new Date(at) });
    const second = await publish({
      title: "Despues del cursor",
      createdAt: new Date(at + 1000),
    });

    const ids = (
      await runNewNoticesSince({ createdAt: first.createdAt, id: first.id })
    ).map((row) => row.id);

    expect(ids).toContain(second.id);
    expect(ids).not.toContain(first.id);
  });

  it("delivers two avisos published in the same millisecond, and neither twice", async () => {
    const shared = new Date(BASE.getTime() + 10_000);
    const pair = await Promise.all([
      publish({ title: "Empate simultaneo A", createdAt: shared }),
      publish({ title: "Empate simultaneo B", createdAt: shared }),
    ]);

    // Exactly the production shape: the cursor sits on one row of a batch whose
    // neighbour shares its millisecond. A timestamp only cursor would skip the
    // second one forever.
    const [first, second] = [...pair].sort((a, b) => a.id.localeCompare(b.id));

    const ids = (
      await runNewNoticesSince({ createdAt: first.createdAt, id: first.id })
    ).map((row) => row.id);

    expect(ids).toContain(second.id);
    expect(ids).not.toContain(first.id);

    // And the cursor the batch produced delivers nothing of this pair again. One
    // pointing at the first row of the batch would replay forever.
    const batch = describeBatch(
      await runNewNoticesSince({ createdAt: first.createdAt, id: first.id }),
    );
    const next = (
      await runNewNoticesSince(parseCursor(batch?.cursor ?? null))
    ).map((row) => row.id);
    const replayed = next.filter((id) => pair.some((row) => row.id === id));

    expect(replayed).toEqual([]);
  });

  it("counts only the tab that was asked for", async () => {
    const at = BASE.getTime() + 20_000;
    const anchor = await publish({ title: "Ancla por tipo", createdAt: new Date(at) });
    const lost = await publish({ title: "Perdido del stream", createdAt: new Date(at + 1000) });
    const found = await publish({
      title: "Encontrado del stream",
      type: "FOUND",
      createdAt: new Date(at + 2000),
    });

    const lostIds = (
      await runNewNoticesSince({ createdAt: anchor.createdAt, id: anchor.id }, "LOST")
    ).map((row) => row.id);
    const foundIds = (
      await runNewNoticesSince({ createdAt: anchor.createdAt, id: anchor.id }, "FOUND")
    ).map((row) => row.id);

    expect(lostIds).toContain(lost.id);
    expect(lostIds).not.toContain(found.id);

    expect(foundIds).toContain(found.id);
    expect(foundIds).not.toContain(lost.id);
  });

  it("does not report a resolved aviso as new", async () => {
    const at = BASE.getTime() + 40_000;
    const anchor = await publish({ title: "Ancla antes de resolver", createdAt: new Date(at) });
    const resolved = await publish({
      title: "Se resuelve enseguida",
      createdAt: new Date(at + 1000),
    });

    await prisma.listing.update({
      where: { id: resolved.id },
      data: { status: "RESOLVED", resolvedAt: new Date() },
    });

    const ids = (
      await runNewNoticesSince({ createdAt: anchor.createdAt, id: anchor.id })
    ).map((row) => row.id);

    expect(ids).not.toContain(resolved.id);
  });

  it("leaves the cursor of the caller alone, so a bad row cannot lose the stream", async () => {
    const anchor = await publish({ title: "Ancla de lectura", createdAt: BASE });
    const cursor = { createdAt: anchor.createdAt, id: anchor.id };
    const before = encodeCursor(cursor);

    await runNewNoticesSince(cursor);

    expect(encodeCursor(cursor)).toBe(before);
  });
});