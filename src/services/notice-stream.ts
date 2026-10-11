import "server-only";

import { prisma, Prisma } from "@/lib/prisma";
import {
  STREAM_BATCH,
  type NewNoticeRow,
  type ListingChangeRow,
  type NoticeCursor,
} from "@/services/notice-cursor";

export {
  describeBatch,
  describeListingChangeBatch,
  encodeCursor,
  parseCursor,
  cursorFromNow,
  STREAM_BATCH,
  type NewNoticeRow,
  type ListingChangeRow,
  type NoticeCursor,
} from "@/services/notice-cursor";

/**
 * New active avisos of one tab, after the cursor.
 *
 * Raw SQL because the pair comparison has no Prisma equivalent. The first branch
 * of the disjunction is the one `listings_status_createdAt_idx` serves; the
 * second only runs for rows that share the exact millisecond, which is why the
 * tie breaker belongs in the index and not in the query.
 *
 * The alternative to polling is Postgres `NOTIFY`, which is the right answer at a
 * volume where this query starts to matter. It needs a dedicated connection
 * holding a `LISTEN`, a trigger on insert, and a way for the connection pool to
 * survive a database restart. That is three more things to be wrong at three in
 * the morning, for a range read an index answers in well under a millisecond.
 * Recorded as the next step rather than paid for now.
 */
export async function runNewNoticesSince(
  cursor: NoticeCursor | null,
  type?: "LOST" | "FOUND",
): Promise<NewNoticeRow[]> {
  if (!cursor) {
    return [];
  }

  const at = cursor.createdAt.toISOString();

  const rows = await prisma.$queryRaw<NewNoticeRow[]>`
    SELECT "id", "createdAt"
    FROM "listings"
    WHERE "status" = 'ACTIVE'
      ${type ? Prisma.sql`AND "type" = ${type}::"ListingType"` : Prisma.empty}
      AND (
        "createdAt" > ${at}::timestamptz
        OR ("createdAt" = ${at}::timestamptz AND "id" > ${cursor.id}::uuid)
      )
    ORDER BY "createdAt" ASC, "id" ASC
    LIMIT ${STREAM_BATCH}
  `;

  return rows;
}

/**
 * Reads the newest durable lifecycle change for one tab. Changes only signal
 * that the rendered view may be stale, so one cursor can coalesce a backlog.
 * Expiry has no worker or status transition in this project, so the first poll
 * that notices an expired active row materializes its event with a unique key.
 * Concurrent streams are safe.
 */
export async function runListingChangesSince(
  cursor: NoticeCursor | null,
  type?: "LOST" | "FOUND",
): Promise<ListingChangeRow[]> {
  if (!cursor) {
    return [];
  }

  await prisma.$executeRaw`
    WITH expired AS (
      UPDATE "listings"
      SET "expiry_notified_at" = NOW()
      WHERE "status" = 'ACTIVE'
        AND "expires_at" IS NOT NULL
        AND "expires_at" <= NOW()
        AND "expiry_notified_at" IS NULL
      RETURNING "id", "type"
    )
    INSERT INTO "listing_changes" ("listing_id", "listing_type", "kind", "dedupe_key")
    SELECT expired."id", expired."type", 'EXPIRED'::"listing_change_kind",
           'EXPIRED:' || expired."id"::text
    FROM expired
    ON CONFLICT ("dedupe_key") DO NOTHING
  `;

  await prisma.$executeRaw`
    DELETE FROM "listing_changes"
    WHERE "occurred_at" < NOW() - INTERVAL '24 hours'
  `;

  const at = cursor.createdAt.toISOString();
  return prisma.$queryRaw<ListingChangeRow[]>`
    SELECT "id", "occurred_at" AS "occurredAt", "kind"
    FROM "listing_changes"
    WHERE "occurred_at" >= NOW() - INTERVAL '24 hours'
      ${type ? Prisma.sql`AND "listing_type" = ${type}::"ListingType"` : Prisma.empty}
      AND (
        "occurred_at" > ${at}::timestamptz
        OR ("occurred_at" = ${at}::timestamptz AND "id" > ${cursor.id}::uuid)
      )
    ORDER BY "occurred_at" DESC, "id" DESC
    LIMIT 1
  `;
}
