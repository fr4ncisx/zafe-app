CREATE TYPE "listing_change_kind" AS ENUM ('CREATED', 'RESOLVED', 'DELETED', 'EXPIRED', 'RESET');

ALTER TABLE "listings" ADD COLUMN "expiry_notified_at" TIMESTAMPTZ(3);

CREATE TABLE "listing_changes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "listing_id" UUID,
    "listing_type" "ListingType" NOT NULL,
    "kind" "listing_change_kind" NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dedupe_key" VARCHAR(100),

    CONSTRAINT "listing_changes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "listing_changes_dedupe_key_key" ON "listing_changes"("dedupe_key");
CREATE INDEX "listing_changes_occurred_at_id_idx" ON "listing_changes"("occurred_at", "id");
CREATE INDEX "listing_changes_listing_type_occurred_at_id_idx" ON "listing_changes"("listing_type", "occurred_at", "id");
