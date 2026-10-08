-- CreateEnum
CREATE TYPE "ListingCategory" AS ENUM ('OBJECT', 'PET');

-- DropIndex
DROP INDEX "listings_geom_gist_idx";

-- DropIndex
DROP INDEX "listings_reveal_count_idx";

-- DropIndex
DROP INDEX "listings_search_text_trgm_idx";

-- DropIndex
DROP INDEX "listings_tags_gin_idx";

-- DropIndex
DROP INDEX "listings_user_created_at_id_idx";

-- AlterTable
ALTER TABLE "categories" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "listings" ADD COLUMN     "share_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "view_count" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "expires_at" SET DATA TYPE TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "listings_reveal_count_idx" ON "listings"("reveal_count");

-- CreateIndex
CREATE INDEX "listings_view_count_idx" ON "listings"("view_count");

-- RenameIndex
ALTER INDEX "listings_type_status_reason_created_at_idx" RENAME TO "listings_type_status_resolved_reason_createdAt_idx";
