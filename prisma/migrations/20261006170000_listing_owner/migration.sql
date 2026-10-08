-- A notice belongs to the account that published it.
--
-- Publishing used to leave no trace of who published: the private link was the
-- only owner, a string in a clipboard that a phone loses. The account already
-- gates publishing since phase 4, so recording it costs one nullable column and
-- buys back every notice whose link is gone.
--
-- Nullable because every existing row predates accounts owning notices, and
-- those rows keep working exactly as before: the private link still manages
-- them from any browser. There is no foreign key because the accounts live in
-- `auth.users`, which Prisma does not manage; a bare uuid is all this needs,
-- and a cascade off a table this project does not own would be a promise it
-- cannot keep.
--
-- Not personal data on its own: it says which account, never who, and it never
-- leaves the server except inside the owner's own list.

ALTER TABLE "listings"
  ADD COLUMN IF NOT EXISTS "user_id" UUID;

CREATE INDEX IF NOT EXISTS "listings_user_id_idx" ON "listings"("user_id");
