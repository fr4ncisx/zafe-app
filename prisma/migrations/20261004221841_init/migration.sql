-- PostGIS, before anything that uses it.
--
-- The `listings` table has a `geography` column, so this has to be the first
-- statement in the first migration rather than something a later one arranges.
--
-- The schema matters. A plain PostGIS image installs into `public`; Supabase
-- installs into `extensions`, and there `geography` does not resolve unqualified.
-- Pinning the search path covers both, so the same migrations run on a developer's
-- machine and on a hosted project without a branch. The application's own
-- connection needs the same path, which is why `DATABASE_URL` carries it.
CREATE SCHEMA IF NOT EXISTS extensions;

CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

SET search_path TO public, extensions;

-- CreateEnum
CREATE TYPE "ListingType" AS ENUM ('LOST', 'FOUND');

-- CreateEnum
CREATE TYPE "ListingCategory" AS ENUM ('OBJECT', 'PET');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('ACTIVE', 'RESOLVED');

-- CreateEnum
CREATE TYPE "LocationKind" AS ENUM ('POINT', 'AREA', 'ROUTE');

-- CreateTable
CREATE TABLE "listings" (
    "id" UUID NOT NULL,
    "type" "ListingType" NOT NULL,
    "category" "ListingCategory" NOT NULL,
    "status" "ListingStatus" NOT NULL DEFAULT 'ACTIVE',
    "title" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL,
    "locationLabel" VARCHAR(160) NOT NULL,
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

    CONSTRAINT "listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_subscriptions" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "listingId" UUID NOT NULL,
    "tokenHash" VARCHAR(128) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "listings_deletionTokenHash_key" ON "listings"("deletionTokenHash");

-- CreateIndex
CREATE INDEX "listings_type_status_createdAt_idx" ON "listings"("type", "status", "createdAt");

-- CreateIndex
CREATE INDEX "listings_category_status_idx" ON "listings"("category", "status");

-- CreateIndex
CREATE INDEX "listings_status_createdAt_idx" ON "listings"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "notification_subscriptions_tokenHash_key" ON "notification_subscriptions"("tokenHash");

-- CreateIndex
CREATE INDEX "notification_subscriptions_listingId_idx" ON "notification_subscriptions"("listingId");
