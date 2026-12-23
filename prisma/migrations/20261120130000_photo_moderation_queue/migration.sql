CREATE TYPE "photo_moderation_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED');

CREATE TABLE "photo_moderation_reviews" (
    "id" UUID PRIMARY KEY,
    "owner_id" TEXT NOT NULL,
    "status" "photo_moderation_status" NOT NULL DEFAULT 'PENDING',
    "payload" BYTEA,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL
);

CREATE INDEX "photo_moderation_reviews_status_expires_at_idx"
ON "photo_moderation_reviews" ("status", "expires_at");

CREATE TABLE "photo_moderation_events" (
    "id" UUID PRIMARY KEY,
    "review_id" UUID NOT NULL,
    "actor_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "photo_moderation_events_created_at_idx" ON "photo_moderation_events" ("created_at");
