-- Per-realtor showing calendars for the Tour Builder.
-- Every member account owns ONE calendar (created with the account).
-- Bookings land on the listing realtor's own calendar — never a shared
-- one — and double-booking is prevented by the partial unique index.
-- Same access model as the other builder_* tables: service-role only,
-- RLS enabled with no public policies.

create table if not exists public.builder_calendars (
  id bigint generated always as identity primary key,
  account_id bigint not null unique references public.builder_accounts (id) on delete cascade,
  timezone text not null default 'America/New_York',
  slot_minutes integer not null default 30,
  -- {"mon":{"start":"09:00","end":"18:00"}, ..., "sun":null}
  availability jsonb not null default '{"mon":{"start":"09:00","end":"18:00"},"tue":{"start":"09:00","end":"18:00"},"wed":{"start":"09:00","end":"18:00"},"thu":{"start":"09:00","end":"18:00"},"fri":{"start":"09:00","end":"18:00"},"sat":{"start":"09:00","end":"18:00"},"sun":null}'::jsonb,
  notify_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.builder_bookings (
  id bigint generated always as identity primary key,
  calendar_id bigint not null references public.builder_calendars (id) on delete cascade,
  submission_id bigint not null references public.builder_submissions (id) on delete cascade,
  account_id bigint not null references public.builder_accounts (id) on delete cascade,
  lead_id bigint references public.builder_leads (id) on delete set null,
  buyer_first_name text not null default '',
  buyer_last_name text not null default '',
  buyer_email text not null default '',
  buyer_phone text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'booked' check (status in ('booked', 'cancelled')),
  source text not null default 'tour_page' check (source in ('tour_page', 'carol', 'sample')),
  is_sample boolean not null default false,
  -- Delivery outcome of the latest notification round (booking /
  -- cancellation / reschedule), recorded per side.
  notify_realtor_status text not null default '',
  notify_realtor_detail text not null default '',
  notify_buyer_status text not null default '',
  notify_buyer_detail text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One live booking per calendar per start time: the double-booking guard.
create unique index if not exists builder_bookings_one_live_per_slot
  on public.builder_bookings (calendar_id, starts_at)
  where status = 'booked';

create index if not exists builder_bookings_account_starts_idx
  on public.builder_bookings (account_id, starts_at);

alter table public.builder_calendars enable row level security;
alter table public.builder_bookings enable row level security;
