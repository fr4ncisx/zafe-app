-- Dynamic categories and automatic tags.
--
-- The old `ListingCategory` enum held two fixed values, OBJECT and PET. The
-- vocabulary of what people actually lose is neither of those, so the enum is
-- replaced by a table the tagger fills in from the text, and the tags are the
-- attributes the same pass reads out of it.
--
-- This is the last moment this change is cheap: the table has no rows, nothing
-- is deployed, and there is no production data to migrate. After a deploy it
-- becomes a migration on live data.

CREATE TABLE "categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "slug" VARCHAR(60) NOT NULL,
  "label" VARCHAR(60) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- Rebuilt to drop the enum column, which is the only way Postgres removes an
-- enum attribute. The new table is created without named constraints, because a
-- constraint name is unique per schema and the ones below still belong to the
-- table this one replaces.
CREATE TABLE "_new_listings" (
  "id" UUID NOT NULL,
  "type" "ListingType" NOT NULL,
  "status" "ListingStatus" NOT NULL DEFAULT 'ACTIVE',
  "categoryId" UUID,
  "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "title" VARCHAR(120) NOT NULL,
  "description" TEXT NOT NULL,
  "locationLabel" VARCHAR(160) NOT NULL,
  "search_text" TEXT NOT NULL,
  "locationKind" "LocationKind" NOT NULL DEFAULT 'POINT',
  "lat" DOUBLE PRECISION NOT NULL,
  "lng" DOUBLE PRECISION NOT NULL,
  "radiusM" INTEGER,
  "geom" geography(Geometry, 4326),
  "contactCiphertext" TEXT NOT NULL,
  "photoKey" VARCHAR(255) NOT NULL,
  "photoUrl" VARCHAR(1024) NOT NULL,
  "deletionTokenHash" VARCHAR(128) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "resolvedAt" TIMESTAMP(3),

  PRIMARY KEY ("id")
);

-- The dropped column carried nothing the tagger cannot read back out of the
-- text, so it is not copied.
INSERT INTO "_new_listings" (
  "id", "type", "status", "title", "description", "locationLabel", "search_text",
  "locationKind", "lat", "lng", "radiusM", "geom", "contactCiphertext", "photoKey",
  "photoUrl", "deletionTokenHash", "createdAt", "updatedAt", "resolvedAt"
)
SELECT
  "id", "type", "status", "title", "description", "locationLabel", "search_text",
  "locationKind", "lat", "lng", "radiusM", "geom", "contactCiphertext", "photoKey",
  "photoUrl", "deletionTokenHash", "createdAt", "updatedAt", "resolvedAt"
FROM "listings";

DROP TABLE "listings";

ALTER TABLE "_new_listings" RENAME TO "listings";
ALTER TABLE "listings" RENAME CONSTRAINT "_new_listings_pkey" TO "listings_pkey";

CREATE UNIQUE INDEX "listings_deletionTokenHash_key" ON "listings"("deletionTokenHash");
CREATE INDEX "listings_type_status_createdAt_idx" ON "listings"("type", "status", "createdAt");
CREATE INDEX "listings_status_createdAt_idx" ON "listings"("status", "createdAt");
CREATE INDEX "listings_categoryId_status_idx" ON "listings"("categoryId", "status");

-- Rebuilt because the table it lived on was rebuilt.
CREATE INDEX "listings_geom_gist_idx" ON "listings" USING GIST ("geom");

-- `tags && ARRAY[...]` is how the filter chips ask for a listing carrying any of
-- the selected tags. Without this index the chip filter is a sequential scan.
CREATE INDEX "listings_tags_gin_idx" ON "listings" USING GIN ("tags");

-- An area without a radius would be silently meaningless. The original was
-- dropped with the table.
ALTER TABLE "listings"
  ADD CONSTRAINT "listings_area_radius_check"
  CHECK ("locationKind" <> 'AREA' OR "radiusM" IS NOT NULL);

ALTER TABLE "listings"
  ADD CONSTRAINT "listings_categoryId_fkey"
  FOREIGN KEY ("categoryId") REFERENCES "categories"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

DROP TYPE "ListingCategory";

-- Email alerts were a Phase 2 stub and this site sends no mail at all. The
-- table is dropped rather than left behind holding addresses nobody collects.
DROP TABLE "notification_subscriptions";

COMMENT ON TABLE "categories" IS
  'Kinds of thing, learned from what people write. Grows with the site.';
COMMENT ON COLUMN "listings"."tags" IS
  'Attributes the tagger read out of title, description and location label. Folded and lowercase.';