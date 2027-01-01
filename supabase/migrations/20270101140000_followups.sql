-- PropertyPilot Tour Builder — personalised open-house follow-ups.
-- A guestbook sign-in (a lead) for a listing creates a follow-up video
-- job: the tour's host greets the guest by name, presents the home, and
-- the video closes on the listing agent's contact card. Jobs are only
-- generated when HEYGEN_API_KEY is configured; until then they sit in
-- an honest "not_configured" state and are never marked sent.
create table if not exists public.builder_followup_settings (
  submission_id bigint primary key
    references public.builder_submissions (id) on delete cascade,
  enabled boolean not null default true,
  send_timing text not null default 'same_evening'
    check (send_timing in ('immediate', 'same_evening', 'next_morning')),
  updated_at timestamptz not null default now()
);

create table if not exists public.builder_followup_jobs (
  id bigint generated always as identity primary key,
  lead_id bigint references public.builder_leads (id) on delete set null,
  submission_id bigint not null
    references public.builder_submissions (id) on delete cascade,
  account_id bigint references public.builder_accounts (id) on delete set null,
  guest_first_name text not null default '',
  guest_last_name text not null default '',
  guest_email text not null default '',
  guest_phone text not null default '',
  status text not null default 'not_configured'
    check (status in ('not_configured', 'queued', 'generating', 'ready', 'sent', 'failed')),
  watch_token text not null unique,
  heygen_video_id text,
  video_url text,
  script text not null default '',
  email_subject text not null default '',
  email_body text not null default '',
  cost_cents integer,
  send_after timestamptz,
  email_status text not null default 'not_sent',
  email_detail text not null default '',
  sent_at timestamptz,
  failure_reason text not null default '',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists builder_followup_jobs_submission_idx
  on public.builder_followup_jobs (submission_id, created_at desc);
create index if not exists builder_followup_jobs_status_idx
  on public.builder_followup_jobs (status, send_after);
create index if not exists builder_followup_jobs_lead_idx
  on public.builder_followup_jobs (lead_id);
