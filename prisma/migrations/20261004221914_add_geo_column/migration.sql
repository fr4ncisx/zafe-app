-- Geo support. Prisma cannot express spatial indexes, so this migration is
-- hand written SQL on purpose.

-- The extension itself is created by the init migration, which cannot do without
-- it: the table already has a `geography` column by then. This migration only adds
-- what a plain column cannot carry.

-- Spatial index backing ST_DWithin, viewport and distance queries.
SET search_path TO public, extensions;
CREATE INDEX "listings_geom_gist_idx" ON "listings" USING GIST ("geom");

-- An area without a radius would be silently meaningless.
ALTER TABLE "listings"
  ADD CONSTRAINT "listings_area_radius_check"
  CHECK ("locationKind" <> 'AREA' OR "radiusM" IS NOT NULL);

-- Note: `lat` and `lng` hold the centroid of `geom` and are written by the
-- application in the same statement. They exist so cards, ordering and OG
-- images never have to read the full geometry.