-- A notice does not have to carry a photograph.
--
-- The form refused to publish without one, the api required it and the column was
-- NOT NULL, so the site could not accept the single most common lost and found
-- case in the country: a licence plate with nothing to photograph but the
-- domain, a document, a set of keys on a ring. The information exists in the
-- text, which the search already folds, so refusing the notice bought nothing and
-- cost the exact case the site exists for.
--
-- Nullable, not defaulted to an empty string. An empty key would be a photograph
-- that does not exist, and every reader would have to know that "" means no
-- picture rather than a broken one.

ALTER TABLE "listings"
  ALTER COLUMN "photoKey" DROP NOT NULL,
  ALTER COLUMN "photoUrl" DROP NOT NULL;
