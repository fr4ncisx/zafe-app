-- Searchable copy of the notice text.
--
-- A visitor types "camara" and expects to find "Cámara", and typing two words in
-- any order should find the notice. Both need a folded copy of the text, written
-- once when the notice is created, because Postgres has no immutable accent
-- folding function to build it as a generated column.
--
-- The folding here mirrors `foldForSearch` in `src/lib/search.ts`: lowercase plus
-- accent removal. It uses `translate` rather than the `unaccent` extension on
-- purpose, so the migration needs no extension beyond what PostGIS already
-- requires.
--
-- The column is added without a default and only then made NOT NULL, so the
-- database never holds a row whose searchable text was forgotten. Prisma also
-- requires it on create, which turns that mistake into a type error.
ALTER TABLE "listings" ADD COLUMN "search_text" text;

-- Backfill for the notices that already exist. Lowercase first, then translate,
-- so the uppercase accented letters have something to fold onto.
UPDATE "listings"
SET "search_text" = lower(
  translate(
    "title" || ' ' || "description" || ' ' || "locationLabel",
    'áàäâãÁÀÄÂÃéèëêÉÈËÊíìïîÍÌÏÎóòöôõÓÒÖÔÕúùüûÚÙÜÛñÑçÇ',
    'aaaaaAAAAAeeeeEEEEiiiiIIIIoooooOOOOOuuuuUUUUnnCc'
  )
);

ALTER TABLE "listings" ALTER COLUMN "search_text" SET NOT NULL;

-- `contains` becomes `ILIKE '%term%'`. A trigram index would speed it up once
-- the table grows past what a sequential scan on one narrow column handles in a
-- few milliseconds, and it needs the pg_trgm extension. Not added yet on
-- purpose: the data cache absorbs the repeats, and the extension is one more
-- thing to enable on Supabase and in CI.
COMMENT ON COLUMN "listings"."search_text" IS
  'Lowercase, accent free copy of title, description and location label. Written on create, never read by the client.';
