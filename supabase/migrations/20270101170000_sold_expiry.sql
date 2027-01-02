-- Sold-tour expiry (Jan 2, 2027 — Glenn's rule).
--
-- A tour marked Sold stays up free as the member's showcase for
-- 90 days after the sale, then it stops: the public tour page serves
-- a branded "This tour has ended" page instead of the tour content
-- (enforced on read in src/lib/builder/member-pages.ts via
-- isSoldExpired in src/lib/builder/service.ts — no cron involved).
-- The row itself is never deleted; the member can still bring the
-- tour back to active from the dashboard, which clears sold_at.
--
-- Additive only. Rows already sold get sold_at backfilled from
-- updated_at (the closest recorded sale time) so the 90 days run
-- from when they were marked sold, not from this migration.
-- Apply alongside the earlier builder migrations
-- (20270101120000–20270101160000) in the PropertyPilot Supabase project.

alter table builder_submissions
  add column if not exists sold_at timestamptz;

update builder_submissions
  set sold_at = updated_at
  where listing_status = 'sold' and sold_at is null;
