-- Why the resolve flow asks a question it never used to ask.
--
-- Marking a notice resolved used to be a single button, and that button means two
-- completely different things: "someone found it" and "I gave up looking". The
-- site wants to be able to say how many people got their thing back, and one
-- button cannot answer that. Counting both would claim credit for people who
-- recovered nothing, and a counter that flatters is worse than no counter.
--
-- Nullable on purpose, in two ways. The column is nullable because rows written
-- before this migration have no reason, and a backfill would be inventing data.
-- The enum has a third value, UNKNOWN, for the same reason: a row that predates
-- the question must be able to say so rather than being counted as recovered.
--
-- Only lost notices ever carry a reason. A found notice that gets resolved was
-- handed over, which is not a recovery, and the site does not count those at all.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'listing_resolve_reason') THEN
    CREATE TYPE "listing_resolve_reason" AS ENUM (
      'RECOVERED',
      'GAVE_UP',
      'UNKNOWN'
    );
  END IF;
END
$$;

ALTER TABLE "listings"
  ADD COLUMN IF NOT EXISTS "resolved_reason" "listing_resolve_reason";

-- The counter reads resolved lost notices by reason, and without this it sorts
-- and filters on a column with no index while the table is being scanned anyway.
CREATE INDEX IF NOT EXISTS "listings_type_status_reason_created_at_idx"
  ON "listings" ("type", "status", "resolved_reason", "createdAt");
