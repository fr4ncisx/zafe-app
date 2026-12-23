BEGIN;

CREATE TYPE "listing_photo_state" AS ENUM ('UPLOADING', 'PENDING', 'ATTACHED', 'DELETING');

CREATE TABLE "listing_photos" (
    "key" VARCHAR(255) PRIMARY KEY,
    "owner_id" TEXT,
    "state" "listing_photo_state" NOT NULL,
    "due_at" TIMESTAMPTZ(3)
);

CREATE INDEX "listing_photos_due_at_key_idx" ON "listing_photos" ("due_at", "key");
CREATE INDEX "listings_photoKey_idx" ON "listings" ("photoKey");

INSERT INTO "listing_photos" ("key", "state")
SELECT DISTINCT "photoKey", 'ATTACHED'::"listing_photo_state"
FROM "listings"
WHERE "photoKey" IS NOT NULL AND "photoKey" <> '';

COMMIT;
