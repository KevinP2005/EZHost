-- ============================================================
-- GROUP OFFER TEXT – editable group conditions per property
-- ============================================================
-- The group offer mail (first: Rumer Hof) shows the property's group
-- conditions: minimum size, free places, half board, cancellation and payment
-- terms, bank details. Stored as limited HTML (p, ul, li, strong, em, br);
-- everything else is escaped when the mail is rendered.
--
-- Purely additive and nullable: NULL keeps the template's default text, so
-- this is safe to apply before the code that reads it is deployed.

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS group_offer_text TEXT;

COMMENT ON COLUMN properties.group_offer_text IS
  'Group conditions shown in group offer mails (limited HTML: p, ul, li, strong, em, br). NULL = template default.';
