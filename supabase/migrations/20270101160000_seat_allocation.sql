-- Brokerage seat slot allocation (Jan 1, 2027).
--
-- A seat (builder_accounts row with parent_id set) gets an
-- allocated_slots count: the share of the brokerage owner's pack the
-- owner has assigned to that agent. The split across all seats can
-- never exceed the pack size, an allocation never drops below the
-- seat's live tours, and a seat can only submit inside its own
-- allocation — all validated in the app layer
-- (src/lib/builder/allocation.ts), with the non-negative check kept
-- here as a backstop. Applies to any multi-slot pack (Trio 3, Five 5,
-- Team 10, Brokerage 25); a Single has nothing to split.
--
-- Additive only. NULL means "not allocated yet" and reads as 0.
-- Apply alongside the earlier builder migrations
-- (20270101120000–20270101150000) in the PropertyPilot Supabase project.

alter table builder_accounts
  add column if not exists allocated_slots integer;

alter table builder_accounts
  drop constraint if exists builder_accounts_allocated_slots_nonnegative;

alter table builder_accounts
  add constraint builder_accounts_allocated_slots_nonnegative
  check (allocated_slots is null or allocated_slots >= 0);
