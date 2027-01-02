import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";

/**
 * Untyped service-role client for the builder_* tables.
 * The site's generated Database type does not include the builder tables,
 * so this client is deliberately untyped; all access is server-side only.
 */
export function builderDb(): SupabaseClient {
  const url = env.supabase.url;
  const serviceRoleKey = env.supabase.serviceRoleKey;
  if (!url || !serviceRoleKey) {
    throw new Error(
      "Tour Builder database is not configured: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.",
    );
  }
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface BuilderAccount {
  id: number;
  email: string;
  name: string;
  brokerage: string;
  phone: string;
  personal_subdomain: string;
  kind: "agent" | "brokerage";
  parent_id: number | null;
  /** Seats only: slots the brokerage owner has allocated to this seat
      from the pack (migration 20270101160000). Null on owners/agents
      and on seats the owner hasn't allocated yet — both read as 0. */
  allocated_slots: number | null;
  is_admin: boolean;
  pack_tier: string | null;
  pack_slots: number;
  pack_price_dollars: number;
  pack_active: boolean;
  last_sign_in_at: string | null;
  sign_in_count: number;
  created_at: string;
}

export interface BuilderOrder {
  id: number;
  account_id: number;
  tier: string;
  label: string;
  price_dollars: number;
  billing: "one_time" | "monthly";
  stripe_price_id: string;
  status: "pending_payment" | "paid" | "cancelled";
  access_token: string;
  stripe_session_id: string | null;
  checkout_url: string | null;
  checkout_state: string;
  created_at: string;
  paid_at: string | null;
}

export interface BuilderSubmission {
  id: number;
  account_id: number;
  manage_token: string;
  status: "submitted" | "in_production" | "delivered";
  listing_status: "active" | "sold";
  /** When the tour was marked sold; null while active. Sold tours stop
      serving 90 days after this (see isSoldExpired in service.ts). */
  sold_at: string | null;
  packet: Record<string, unknown>;
  property_code: string | null;
  revision: number;
  ghl_status: string;
  ghl_detail: string;
  email_status: string;
  created_at: string;
  updated_at: string;
}

export type FollowupTiming = "immediate" | "same_evening" | "next_morning";

export interface BuilderFollowupSetting {
  submission_id: number;
  enabled: boolean;
  send_timing: FollowupTiming;
  updated_at: string;
}

export interface DayAvailability {
  start: string; // "09:00"
  end: string; // "18:00"
}

/** Weekly availability keyed by weekday: mon..sun (null = day off). */
export type CalendarAvailability = Record<string, DayAvailability | null>;

export interface BuilderCalendar {
  id: number;
  account_id: number;
  timezone: string;
  slot_minutes: number;
  availability: CalendarAvailability;
  notify_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export type BookingStatus = "booked" | "cancelled";

export interface BuilderBooking {
  id: number;
  calendar_id: number;
  submission_id: number;
  account_id: number;
  lead_id: number | null;
  buyer_first_name: string;
  buyer_last_name: string;
  buyer_email: string;
  buyer_phone: string;
  starts_at: string;
  ends_at: string;
  status: BookingStatus;
  source: string;
  is_sample: boolean;
  notify_realtor_status: string;
  notify_realtor_detail: string;
  notify_buyer_status: string;
  notify_buyer_detail: string;
  created_at: string;
  updated_at: string;
}

export type FollowupJobStatus =
  | "not_configured"
  | "queued"
  | "generating"
  | "ready"
  | "sent"
  | "failed";

export interface BuilderFollowupJob {
  id: number;
  lead_id: number | null;
  submission_id: number;
  account_id: number | null;
  guest_first_name: string;
  guest_last_name: string;
  guest_email: string;
  guest_phone: string;
  status: FollowupJobStatus;
  watch_token: string;
  heygen_video_id: string | null;
  video_url: string | null;
  script: string;
  email_subject: string;
  email_body: string;
  cost_cents: number | null;
  send_after: string | null;
  email_status: string;
  email_detail: string;
  sent_at: string | null;
  failure_reason: string;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface BuilderLead {
  id: number;
  account_id: number | null;
  submission_id: number | null;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  listing_tag: string;
  source: string;
  ghl_status: string;
  ghl_detail: string;
  created_at: string;
}
