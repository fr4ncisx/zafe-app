/**
 * Where a live updates stream is in the list of avisos.
 *
 * A pair, not a timestamp. Two avisos published in the same millisecond are
 * ordinary rather than exotic: a person double tapping the publish button is
 * enough. Ordering by `createdAt` alone would leave the second one behind the
 * cursor forever, and it would never appear in anybody's live list.
 *
 * Pure on purpose, and separate from the query that uses it. This file imports
 * nothing, so the unit suite can pin the parsing and the framing without a
 * database, and the query module can import Prisma without dragging env
 * validation into a test about a string.
 */

/** How many rows one poll reports. More than this and the next poll carries the rest. */
export const STREAM_BATCH = 20;

/**
 * How far back a cursor may point.
 *
 * A hand edited `Last-Event-ID` is untrusted input, and without a floor one
 * could ask for every aviso ever published. Before the site existed there is
 * nothing to report, so anything older means the header is junk and the stream
 * starts from now instead.
 */
const CURSOR_EPOCH = Date.UTC(2026, 0, 1);

/** Nothing is published in the future, so a cursor ahead of now is junk too. */
const MAX_CLOCK_SKEW_MS = 60_000;

export type NoticeCursor = {
  createdAt: Date;
  id: string;
};

/**
 * The cursor as it travels: epoch milliseconds, a dot, then the uuid.
 *
 * The dot is not decoration. A uuid has dashes in it, so any dash based separator
 * would have to know which dash it was splitting on, and an id in another shape
 * would parse as something valid and wrong.
 */
export function encodeCursor(cursor: NoticeCursor): string {
  return `${cursor.createdAt.getTime()}.${cursor.id}`;
}

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reads a cursor back, or returns null when the input is not one.
 *
 * Null means "start from now", never "start from the beginning". A malformed
 * header should cost the visitor the live updates for this connection, not hand
 * them the whole table.
 */
export function parseCursor(
  raw: string | null | undefined,
  now = new Date(),
): NoticeCursor | null {
  if (!raw) {
    return null;
  }

  const separator = raw.indexOf(".");

  if (separator <= 0) {
    return null;
  }

  const millis = Number(raw.slice(0, separator));

  if (!Number.isSafeInteger(millis)) {
    return null;
  }

  const id = UUID.exec(raw.slice(separator + 1))?.[0];

  if (!id) {
    return null;
  }

  const createdAt = new Date(millis);

  if (Number.isNaN(createdAt.getTime())) {
    return null;
  }

  if (
    createdAt.getTime() < CURSOR_EPOCH ||
    createdAt.getTime() > now.getTime() + MAX_CLOCK_SKEW_MS
  ) {
    return null;
  }

  return { createdAt, id: id.toLowerCase() };
}

/** A row the stream needs: enough to count it and to move the cursor. */
export type NewNoticeRow = {
  id: string;
  createdAt: Date;
};

export type ListingChangeKind = "CREATED" | "RESOLVED" | "DELETED" | "EXPIRED" | "RESET";

export type ListingChangeRow = {
  id: string;
  occurredAt: Date;
  kind: ListingChangeKind;
};

/**
 * What one poll found.
 *
 * Null when there was nothing, which the caller turns into silence rather than an
 * event with a count of zero: a client told "0 new" has to decide what that means.
 */
export type NoticeBatch = {
  count: number;
  cursor: string;
};

export function describeBatch(rows: NewNoticeRow[]): NoticeBatch | null {
  const last = rows.at(-1);

  if (!last) {
    return null;
  }

  return {
    count: rows.length,
    cursor: encodeCursor({ createdAt: last.createdAt, id: last.id }),
  };
}

export function describeListingChangeBatch(
  rows: ListingChangeRow[],
): NoticeBatch | null {
  const last = rows.at(-1);

  if (!last) {
    return null;
  }

  return {
    count: rows.length,
    cursor: encodeCursor({ createdAt: last.occurredAt, id: last.id }),
  };
}

/** The cursor a brand new connection starts from: now, before anything exists. */
export function cursorFromNow(now = new Date()): NoticeCursor {
  return { createdAt: now, id: "00000000-0000-0000-0000-000000000000" };
}
