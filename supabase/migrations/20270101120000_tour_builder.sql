-- PropertyPilot Tour Builder (ported from the Muse Space "propertypilot-tour-builder")
-- All builder_* tables are accessed ONLY from server code using the service-role
-- key (which bypasses RLS). RLS is enabled with no public policies on purpose:
-- nothing here is readable or writable through the anon key.

create table if not exists public.builder_accounts (
  id bigint generated always as identity primary key,
  email text not null unique,
  password_hash text not null,
  name text not null default '',
  brokerage text not null default '',
  phone text not null default '',
  personal_subdomain text not null,
  kind text not null default 'agent' check (kind in ('agent', 'brokerage')),
  parent_id bigint references public.builder_accounts (id) on delete set null,
  is_admin boolean not null default false,
  pack_tier text,
  pack_slots integer not null default 0,
  pack_price_dollars integer not null default 0,
  pack_active boolean not null default false,
  last_sign_in_at timestamptz,
  sign_in_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.builder_sessions (
  token_hash text primary key,
  account_id bigint not null references public.builder_accounts (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.builder_activity (
  id bigint generated always as identity primary key,
  account_id bigint not null references public.builder_accounts (id) on delete cascade,
  kind text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.builder_orders (
  id bigint generated always as identity primary key,
  account_id bigint not null references public.builder_accounts (id) on delete cascade,
  tier text not null,
  label text not null,
  price_dollars integer not null,
  billing text not null default 'monthly' check (billing in ('one_time', 'monthly')),
  stripe_price_id text not null,
  status text not null default 'pending_payment' check (status in ('pending_payment', 'paid', 'cancelled')),
  access_token text not null unique,
  stripe_session_id text,
  checkout_url text,
  checkout_state text not null default 'not_configured',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists public.builder_submissions (
  id bigint generated always as identity primary key,
  account_id bigint not null references public.builder_accounts (id) on delete cascade,
  manage_token text not null unique,
  status text not null default 'submitted' check (status in ('submitted', 'in_production', 'delivered')),
  listing_status text not null default 'active' check (listing_status in ('active', 'sold')),
  packet jsonb not null,
  revision integer not null default 0,
  ghl_status text not null default 'not_sent',
  ghl_detail text not null default '',
  email_status text not null default 'not_sent',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.builder_leads (
  id bigint generated always as identity primary key,
  account_id bigint references public.builder_accounts (id) on delete set null,
  submission_id bigint references public.builder_submissions (id) on delete set null,
  first_name text not null default '',
  last_name text not null default '',
  email text not null default '',
  phone text not null default '',
  listing_tag text not null default '',
  source text not null default 'cta',
  ghl_status text not null default 'not_sent',
  ghl_detail text not null default '',
  created_at timestamptz not null default now()
);

-- Subdomains are unique per top-level account; brokerage seats share their
-- brokerage's subdomain, so uniqueness applies only where parent_id is null.
create unique index if not exists builder_accounts_subdomain_unique
  on public.builder_accounts (personal_subdomain) where parent_id is null;

create index if not exists builder_sessions_account_idx on public.builder_sessions (account_id);
create index if not exists builder_activity_account_idx on public.builder_activity (account_id, created_at desc);
create index if not exists builder_orders_account_idx on public.builder_orders (account_id, created_at desc);
create index if not exists builder_submissions_account_idx on public.builder_submissions (account_id, created_at desc);
create index if not exists builder_leads_account_idx on public.builder_leads (account_id, created_at desc);

alter table public.builder_accounts enable row level security;
alter table public.builder_sessions enable row level security;
alter table public.builder_activity enable row level security;
alter table public.builder_orders enable row level security;
alter table public.builder_submissions enable row level security;
alter table public.builder_leads enable row level security;

-- Upload bucket for tour photos, custom host photos, voice samples and logos.
insert into storage.buckets (id, name, public)
values ('builder-uploads', 'builder-uploads', true)
on conflict (id) do nothing;
