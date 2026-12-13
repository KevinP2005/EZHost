-- ============================================================
-- OFFER MAIL FIELDS – guest salutation and address, property contact, rate texts
-- ============================================================
-- The property offer mails (first: Rumer Hof) address the guest as
-- "Sehr geehrter Herr Dr. Mustermann," and print the address line by line,
-- and show the property's own contact data and a guest-facing text per rate.
--
-- Purely additive: every new column is nullable or has a default, existing
-- rows are not touched, and code that does not know the columns keeps working.
-- Safe to apply before the code that reads them is deployed.

-- GUESTS ------------------------------------------------------
-- guests.address stays as is and from now on holds the street line.
ALTER TABLE guests
  ADD COLUMN IF NOT EXISTS salutation TEXT
    CHECK (salutation IS NULL OR salutation IN ('MR', 'MS')),
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS postal_code TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT;

COMMENT ON COLUMN guests.salutation IS 'MR = Herr, MS = Frau, NULL = no salutation.';
COMMENT ON COLUMN guests.title IS 'Academic title, e.g. "Dr.", "Mag."';
COMMENT ON COLUMN guests.address IS 'Street and house number (older rows may hold a full free-text address).';
COMMENT ON COLUMN guests.country IS 'ISO 3166-1 alpha-2 country code, e.g. AT.';

-- PROPERTIES --------------------------------------------------
-- properties.address holds the street line, properties.city the town.
ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS postal_code TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS website TEXT,
  ADD COLUMN IF NOT EXISTS rate_texts JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN properties.rate_texts IS
  'Guest-facing text per booking rate code, e.g. {"breakfast": "Übernachtung mit Frühstück, kostenfreies Storno bis 7 Tage vor Anreise (18:00 Uhr)"}.';
