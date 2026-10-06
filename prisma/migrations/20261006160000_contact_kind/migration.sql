-- A contact is a way to be reached, not a string.
--
-- The column was one free text field, which meant the person who found something
-- had to type "WhatsApp 341 555 1234" and whoever wanted it had to read that back
-- and type the number into another application by hand. Two people doing the same
-- thing badly, with a phone number formatted for a human sitting in a field that
-- wants a number.
--
-- The kind is stored beside the value so the interface can do the right thing with
-- it: wa.me opens WhatsApp, instagram.com opens the app when it is installed, and
-- a mailto hands the address to the mail client. The value itself stays encrypted
-- exactly as before; this column is not personal data, it says which shape the
-- ciphertext is.
--
-- Nullable because every existing row predates the question. Those notices keep
-- working and their contact is still shown as plain text, because a string with no
-- kind is a string and pretending otherwise would be a guess.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'listing_contact_kind') THEN
    CREATE TYPE "listing_contact_kind" AS ENUM ('WHATSAPP', 'INSTAGRAM', 'EMAIL');
  END IF;
END
$$;

ALTER TABLE "listings"
  ADD COLUMN IF NOT EXISTS "contact_kind" "listing_contact_kind";
