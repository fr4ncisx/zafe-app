import { describe, expect, it } from "vitest";

import {
  describeBatch,
  encodeCursor,
  parseCursor,
  type NoticeCursor,
} from "./notice-cursor";

const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";

const NOW = new Date("2026-10-05T12:00:00.000Z");

/** Upstash is not reachable from a unit test and the limiter says so. */
describe("the cursor", () => {
  it("round trips a timestamp and an id", () => {
    const cursor: NoticeCursor = {
      createdAt: new Date("2026-10-05T11:59:00.123Z"),
      id: UUID_A,
    };

    expect(parseCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it("keeps the dot out of the way of the dashes in a uuid", () => {
    // A dash based separator would have to know which dash it was splitting on.
    const raw = encodeCursor({ createdAt: NOW, id: UUID_A });

    expect(raw.startsWith(String(NOW.getTime()))).toBe(true);
    expect(raw.split(".")).toHaveLength(2);
    expect(parseCursor(raw)?.id).toBe(UUID_A);
  });

  it("keeps a uuid that starts with zeroes rather than reading it as a number", () => {
    const zeroes = "00000000-0000-4000-8000-000000000002";

    expect(parseCursor(`${NOW.getTime()}.${zeroes}`)?.id).toBe(zeroes);
  });

  it("refuses a timestamp from before the site existed, whatever the id looks like", () => {
    // `new Date(0)` is 1970 and the floor is 2026, so this is the guard working
    // rather than the id being malformed.
    expect(parseCursor(`0.${UUID_B}`, NOW)).toBeNull();
  });

  it("reads an id in any case, and hands it back in the database's case", () => {
    expect(parseCursor(`${NOW.getTime()}.${UUID_A.toUpperCase()}`)?.id).toBe(UUID_A);
  });

  it("returns null for input that is not a cursor, so the stream starts from now", () => {
    const notCursors = [
      null,
      undefined,
      "",
      "abc",
      "123",             // no separator
      ".123",            // no timestamp
      `123.${UUID_A}`,   // no id
      `${NOW.getTime()}.not-a-uuid`,
      `${NOW.getTime()}.${UUID_A}.extra`,
      `${NOW.getTime() + 1_000_000}.${UUID_A}`, // a minute into the future
    ];

    for (const raw of notCursors) {
      expect(parseCursor(raw, NOW), String(raw)).toBeNull();
    }
  });

  it("refuses a cursor older than the site, so a hand edited header cannot dump the table", () => {
    const beforeLaunch = new Date("2020-01-01T00:00:00.000Z");

    expect(parseCursor(encodeCursor({ createdAt: beforeLaunch, id: UUID_A }), NOW)).toBeNull();
  });

  it("accepts a small amount of clock skew into the future", () => {
    // Browsers and the server do not always agree to the second, and refusing a
    // real cursor because of a second of drift would replay a batch twice.
    const slightlyAhead = new Date(NOW.getTime() + 5_000);

    expect(parseCursor(encodeCursor({ createdAt: slightlyAhead, id: UUID_A }), NOW)).not.toBeNull();
  });
});

describe("describeBatch", () => {
  it("returns null when there is nothing, so the client is not told about a zero", () => {
    expect(describeBatch([])).toBeNull();
  });

  it("counts the batch and points at its last row", () => {
    const batch = describeBatch([
      { id: UUID_A, createdAt: new Date("2026-10-05T10:00:00.000Z") },
      { id: UUID_B, createdAt: new Date("2026-10-05T10:00:01.000Z") },
    ]);

    expect(batch?.count).toBe(2);
    expect(parseCursor(batch?.cursor ?? null)).toEqual({
      createdAt: new Date("2026-10-05T10:00:01.000Z"),
      id: UUID_B,
    });
  });

  it("advances past every row it was given, not just the first", () => {
    // Pointing the cursor at the first row of a batch would replay the rest on
    // every poll, forever.
    const rows = [
      { id: UUID_A, createdAt: new Date("2026-10-05T10:00:00.000Z") },
      { id: UUID_B, createdAt: new Date("2026-10-05T10:00:01.000Z") },
    ];

    const first = describeBatch([rows[0]]);
    const second = describeBatch(rows);

    expect(first?.cursor).not.toBe(second?.cursor);
    expect(parseCursor(second?.cursor ?? null)?.id).toBe(UUID_B);
  });
});