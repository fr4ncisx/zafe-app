-- Query indexes for the public listing surfaces.
--
-- The public feed always filters active notices and orders by createdAt plus id.
-- Partial indexes keep the hot path small while preserving the stable tie-breaker
-- used by offset pagination and the infinite scroll.

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
SET search_path TO public, extensions;

CREATE INDEX IF NOT EXISTS "listings_active_type_created_at_id_idx"
  ON "listings" ("type", "createdAt" DESC, "id" DESC)
  WHERE "status" = 'ACTIVE';

CREATE INDEX IF NOT EXISTS "listings_active_created_at_id_idx"
  ON "listings" ("createdAt" DESC, "id" DESC)
  WHERE "status" = 'ACTIVE';

CREATE INDEX IF NOT EXISTS "listings_active_category_created_at_id_idx"
  ON "listings" ("categoryId", "createdAt" DESC, "id" DESC)
  WHERE "status" = 'ACTIVE';

-- The account page orders all notices by creation time after filtering by owner.
CREATE INDEX IF NOT EXISTS "listings_user_created_at_id_idx"
  ON "listings" ("user_id", "createdAt" DESC, "id" DESC);

-- Search terms are matched as contains/ILIKE. Trigrams prevent a sequential scan
-- once the notice table grows beyond the current small dataset.
CREATE INDEX IF NOT EXISTS "listings_search_text_trgm_idx"
  ON "listings" USING GIN ("search_text" gin_trgm_ops);
