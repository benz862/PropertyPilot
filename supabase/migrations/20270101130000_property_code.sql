-- PropertyPilot Tour Builder — property code for Voice AI (Carol)
-- identification. The code is the house number from the property's own
-- address (14108 Cypress Palm Court -> "14108"), derived at submission
-- time and stored here for lookup. Address is the primary identifier;
-- the code is the backup. No uniqueness is enforced: if two active
-- listings share a house number, the street name in Carol's
-- confirm-back disambiguates, by design.
alter table public.builder_submissions
  add column if not exists property_code text;

create index if not exists builder_submissions_property_code_idx
  on public.builder_submissions (property_code);
