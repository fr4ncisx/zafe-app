-- Interactions and expiry for listings.
--
-- revealCount: how many times a visitor asked for the contact. One integer,
-- no identity, no IP. It is the only interaction the site records and it
-- drives the carousel order. Increments inside the same transaction that
-- serves the contact, so it cannot be lost.
--
-- expiresAt: when an active notice stops being visible. Active listings
-- older than 30 days are filtered out by the query, not by a cron. Resolved
-- listings keep their resolution (RECOVERED counts forever) but stop
-- appearing after 90 days if they have an expiry date set.
--
-- Neither column is personal data: one is a counter, the other a date.

ALTER TABLE "listings"
  ADD COLUMN IF NOT EXISTS "reveal_count" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "listings"
  ADD COLUMN IF NOT EXISTS "expires_at" TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS "listings_reveal_count_idx" ON "listings"("reveal_count" DESC);
CREATE INDEX IF NOT EXISTS "listings_expires_at_idx" ON "listings"("expires_at");