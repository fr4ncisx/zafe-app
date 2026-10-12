SET search_path TO public, extensions;

CREATE INDEX IF NOT EXISTS "listings_geom_gist_idx"
  ON "listings" USING GIST ("geom");
