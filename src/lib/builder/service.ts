import { env } from "@/lib/env";

import {
  allocationTotals,
  packShrinkError,
  validateAllocationChange,
  type SeatAllocationRow,
} from "./allocation";
import { hashPassword, logActivity, newToken, verifyPassword } from "./auth";
import { hostPerformingLine } from "./host-packet";
import {
  ADMIN_EMAIL,
  TOUR_BASE_DOLLARS,
  VOICE_AI_INCLUDED_MINUTES,
  VOICE_AI_PRICE_DOLLARS,
  WHITE_LABEL_PRICE_DOLLARS,
  listingAddressLine,
  listingTag,
  packByTier,
  propertyCodeFromAddress,
} from "./config";
import {
  builderDb,
  type BuilderAccount,
  type BuilderLead,
  type BuilderOrder,
  type BuilderSubmission,
} from "./db";
import { postLeadToGhl, postOrderToGhl } from "./ghl";

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

export async function findAccountByEmail(email: string): Promise<BuilderAccount | null> {
  const { data } = await builderDb()
    .from("builder_accounts")
    .select("*")
    .eq("email", email.toLowerCase())
    .maybeSingle();
  return (data as BuilderAccount | null) ?? null;
}

export async function findAccountBySubdomain(
  subdomain: string,
): Promise<BuilderAccount | null> {
  const { data } = await builderDb()
    .from("builder_accounts")
    .select("*")
    .eq("personal_subdomain", subdomain.toLowerCase())
    .is("parent_id", null)
    .maybeSingle();
  return (data as BuilderAccount | null) ?? null;
}

export async function registerAccount(input: {
  email: string;
  password: string;
  name: string;
  brokerage: string;
  phone: string;
  personalSubdomain: string;
  kind: "agent" | "brokerage";
}): Promise<BuilderAccount> {
  const email = input.email.trim().toLowerCase();
  const subdomain = input.personalSubdomain.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  if (input.password.length < 8) throw new Error("Password must be at least 8 characters.");
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(subdomain)) {
    throw new Error("Your tour address can only use lowercase letters, numbers and hyphens.");
  }
  if (await findAccountByEmail(email)) throw new Error("An account with that email already exists.");
  if (await findAccountBySubdomain(subdomain)) {
    throw new Error("That tour address is taken — try another.");
  }
  const { data, error } = await builderDb()
    .from("builder_accounts")
    .insert({
      email,
      password_hash: hashPassword(input.password),
      name: input.name.trim(),
      brokerage: input.brokerage.trim(),
      phone: input.phone.trim(),
      personal_subdomain: subdomain,
      kind: input.kind,
      is_admin: email === ADMIN_EMAIL,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  const account = data as BuilderAccount;
  // Every account gets its own showing calendar at creation time
  // (defaults come from the table: Mon–Sat 9–6, 30-minute slots,
  // America/New_York, notifications on). ensureCalendar() in
  // calendar.ts also creates one on read for older accounts.
  await builderDb()
    .from("builder_calendars")
    .insert({ account_id: account.id })
    .select("id")
    .maybeSingle();
  await logActivity(account.id, "account_created", "Account created");
  return account;
}

export async function loginAccount(
  email: string,
  password: string,
): Promise<BuilderAccount> {
  const db = builderDb();
  const { data } = await db
    .from("builder_accounts")
    .select("*")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();
  const row = data as (BuilderAccount & { password_hash: string }) | null;
  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new Error("Invalid email or password.");
  }
  await db
    .from("builder_accounts")
    .update({
      last_sign_in_at: new Date().toISOString(),
      sign_in_count: row.sign_in_count + 1,
    })
    .eq("id", row.id);
  await logActivity(row.id, "signed_in", "Signed in");
  return row;
}

/**
 * Profile self-service (Settings): name, company, phone and the
 * member's tour address. Email is the sign-in identity and is not
 * changeable here. The tour address follows the same rules as
 * registration and must stay unique across top-level accounts.
 */
export async function updateProfile(
  account: BuilderAccount,
  input: { name: string; brokerage: string; phone: string; personalSubdomain: string },
): Promise<BuilderAccount> {
  const name = input.name.trim();
  if (!name) throw new Error("Your name can't be empty.");
  const subdomain = input.personalSubdomain.trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(subdomain)) {
    throw new Error("Your tour address can only use lowercase letters, numbers and hyphens.");
  }
  if (subdomain !== account.personal_subdomain) {
    const taken = await findAccountBySubdomain(subdomain);
    if (taken && taken.id !== account.id) {
      throw new Error("That tour address is taken — try another.");
    }
  }
  const { data, error } = await builderDb()
    .from("builder_accounts")
    .update({
      name,
      brokerage: input.brokerage.trim(),
      phone: input.phone.trim(),
      personal_subdomain: subdomain,
    })
    .eq("id", account.id)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await logActivity(account.id, "profile_updated", "Profile updated in Settings");
  return data as BuilderAccount;
}

/**
 * Password change (Settings): the current password must check out,
 * the new one follows the registration rule (8+ characters). The
 * current session stays signed in — the change is confirmed in the
 * UI rather than by bouncing the member to the sign-in page.
 */
export async function changePassword(
  account: BuilderAccount,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  if (newPassword.length < 8) throw new Error("New password must be at least 8 characters.");
  const { data } = await builderDb()
    .from("builder_accounts")
    .select("password_hash")
    .eq("id", account.id)
    .maybeSingle();
  const stored = (data as { password_hash: string } | null)?.password_hash ?? "";
  if (!verifyPassword(currentPassword, stored)) {
    throw new Error("Your current password doesn't match — check it and try again.");
  }
  const { error } = await builderDb()
    .from("builder_accounts")
    .update({ password_hash: hashPassword(newPassword) })
    .eq("id", account.id);
  if (error) throw new Error(error.message);
  await logActivity(account.id, "password_changed", "Password changed in Settings");
}

/** The account whose pack funds this account (a seat uses its brokerage's pack). */
export async function packOwner(account: BuilderAccount): Promise<BuilderAccount> {
  if (account.parent_id) {
    const { data } = await builderDb()
      .from("builder_accounts")
      .select("*")
      .eq("id", account.parent_id)
      .maybeSingle();
    if (data) return data as BuilderAccount;
  }
  return account;
}

/** Account ids whose submissions count against this pack owner's slots. */
export async function packFamilyIds(owner: BuilderAccount): Promise<number[]> {
  const { data } = await builderDb()
    .from("builder_accounts")
    .select("id")
    .eq("parent_id", owner.id);
  const seatIds = ((data ?? []) as { id: number }[]).map((r) => r.id);
  return [owner.id, ...seatIds];
}

export async function slotUsage(owner: BuilderAccount): Promise<{
  used: number;
  active: number;
  sold: number;
  remaining: number;
}> {
  const ids = await packFamilyIds(owner);
  const { data } = await builderDb()
    .from("builder_submissions")
    .select("listing_status")
    .in("account_id", ids);
  const rows = (data ?? []) as { listing_status: string }[];
  const active = rows.filter((r) => r.listing_status === "active").length;
  const sold = rows.filter((r) => r.listing_status === "sold").length;
  return {
    used: active,
    active,
    sold,
    remaining: Math.max(0, owner.pack_slots - active),
  };
}

/** Days a sold tour stays up free as the member's showcase before it
    stops (Glenn, Jan 2 2027: "sold tours stop after 90 days"). */
export const SOLD_SHOWCASE_DAYS = 90;

/**
 * True when a sold tour's 90-day showcase has run out. Enforced on
 * read — the public tour page serves a "This tour has ended" page and
 * the dashboard badges the tour "Ended" — never by deleting the row,
 * so the member can still bring it back to active (which clears
 * sold_at). A sold row with no sold_at (pre-migration data the
 * backfill hasn't reached) can't be aged, so it keeps serving.
 */
export function isSoldExpired(submission: {
  listing_status: string;
  sold_at?: string | null;
}): boolean {
  if (submission.listing_status !== "sold" || !submission.sold_at) {
    return false;
  }
  const soldAt = new Date(submission.sold_at).getTime();
  if (Number.isNaN(soldAt)) return false;
  return Date.now() - soldAt > SOLD_SHOWCASE_DAYS * 24 * 60 * 60 * 1000;
}

/** Live (active) tours one account holds against its slots. */
export async function countActiveSubmissions(accountId: number): Promise<number> {
  const { data } = await builderDb()
    .from("builder_submissions")
    .select("id")
    .eq("account_id", accountId)
    .eq("listing_status", "active");
  return (data ?? []).length;
}

/* ------------------------------------------------------------------ */
/* Brokerage seat slot allocation                                      */
/* ------------------------------------------------------------------ */

export interface SeatSlotRow extends SeatAllocationRow {
  name: string;
  email: string;
}

/** Every seat under this owner, with its allocation and live usage. */
export async function listSeatSlotRows(owner: BuilderAccount): Promise<SeatSlotRow[]> {
  const { data } = await builderDb()
    .from("builder_accounts")
    .select("id, email, name, allocated_slots")
    .eq("parent_id", owner.id)
    .order("created_at", { ascending: true });
  const seats = (data ?? []) as {
    id: number; email: string; name: string; allocated_slots: number | null;
  }[];
  const rows: SeatSlotRow[] = [];
  for (const seat of seats) {
    rows.push({
      seatId: seat.id,
      name: seat.name,
      email: seat.email,
      allocated: Math.max(0, seat.allocated_slots ?? 0),
      used: await countActiveSubmissions(seat.id),
    });
  }
  return rows;
}

/** The owner's allocation picture: pack size, per-seat rows, remainder. */
export async function brokerageSlotSplit(owner: BuilderAccount): Promise<{
  packSlots: number;
  rows: SeatSlotRow[];
  allocatedTotal: number;
  unallocated: number;
}> {
  const rows = await listSeatSlotRows(owner);
  const totals = allocationTotals(owner.pack_slots, rows);
  return { packSlots: owner.pack_slots, rows, ...totals };
}

/**
 * Set one seat's allocation. All rules (whole slots, never below the
 * seat's live tours, sum never above the pack) are validated here on
 * the server — the dashboard editor is only a form over this.
 */
export async function setSeatAllocation(
  owner: BuilderAccount,
  seatId: number,
  next: number,
): Promise<SeatSlotRow[]> {
  const rows = await listSeatSlotRows(owner);
  const verdict = validateAllocationChange({
    packSlots: owner.pack_slots,
    seats: rows,
    seatId,
    next,
  });
  if (!verdict.ok) throw new Error(verdict.error);
  const { error } = await builderDb()
    .from("builder_accounts")
    .update({ allocated_slots: next })
    .eq("id", seatId)
    .eq("parent_id", owner.id);
  if (error) throw new Error(error.message);
  const seat = rows.find((r) => r.seatId === seatId);
  await logActivity(
    owner.id,
    "seat_allocation",
    `Allocated ${next} slot${next === 1 ? "" : "s"} to ${seat?.email ?? `seat ${seatId}`}`,
  );
  return listSeatSlotRows(owner);
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

interface StripeSessionResult {
  id: string;
  url: string;
}

/** Create a Stripe Checkout session over the REST API when a secret key is configured. */
async function createStripeCheckoutSession(input: {
  order: BuilderOrder;
  account: BuilderAccount;
}): Promise<StripeSessionResult | null> {
  const secret = env.stripe.secretKey;
  if (!secret) return null;
  const pack = packByTier(input.order.tier);
  if (!pack) return null;
  const base = env.appUrl.replace(/\/$/, "");
  const params = new URLSearchParams();
  params.set("mode", pack.billing === "one_time" ? "payment" : "subscription");
  params.set("line_items[0][price]", pack.stripePriceId);
  params.set("line_items[0][quantity]", "1");
  params.set("success_url", `${base}/builder/orders?checkout=success&order=${input.order.id}`);
  params.set("cancel_url", `${base}/builder/orders?checkout=cancelled&order=${input.order.id}`);
  params.set("client_reference_id", input.order.access_token);
  params.set("customer_email", input.account.email);
  params.set("metadata[builder_order_id]", String(input.order.id));
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { id?: string; url?: string };
  if (!json.id || !json.url) return null;
  return { id: json.id, url: json.url };
}

export async function createOrder(
  account: BuilderAccount,
  tier: string,
): Promise<BuilderOrder> {
  const pack = packByTier(tier);
  if (!pack) throw new Error("Choose a pack first.");
  const db = builderDb();
  const { data, error } = await db
    .from("builder_orders")
    .insert({
      account_id: account.id,
      tier: pack.tier,
      label: pack.label,
      price_dollars: pack.priceDollars,
      billing: pack.billing,
      stripe_price_id: pack.stripePriceId,
      access_token: newToken(),
      checkout_state: env.stripe.secretKey ? "pending" : "not_configured",
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  let order = data as BuilderOrder;
  // Best-effort live checkout link; the order stands either way and the
  // checkout state is shown honestly on the member's orders page.
  try {
    const session = await createStripeCheckoutSession({ order, account });
    if (session) {
      const { data: updated } = await db
        .from("builder_orders")
        .update({
          stripe_session_id: session.id,
          checkout_url: session.url,
          checkout_state: "link_ready",
        })
        .eq("id", order.id)
        .select("*")
        .single();
      if (updated) order = updated as BuilderOrder;
    }
  } catch {
    // Checkout link creation failed; order remains pending_payment.
  }
  await logActivity(account.id, "order_created", `${pack.label} — order #${order.id}`);
  return order;
}

/** Shared activation path for admin mark-paid and verified Stripe payments. */
export async function activateOrder(order: BuilderOrder): Promise<BuilderOrder> {
  const db = builderDb();
  const pack = packByTier(order.tier);
  if (!pack) throw new Error("That order's pack is unknown.");
  // Pack-shrink guard (the safe option, documented in allocation.ts):
  // a pack change that would shrink the pack below the slots already
  // allocated to the brokerage's agents is blocked — the team
  // reallocates first, then the change goes through.
  const { data: seatRows } = await db
    .from("builder_accounts")
    .select("allocated_slots")
    .eq("parent_id", order.account_id);
  const allocatedTotal = ((seatRows ?? []) as { allocated_slots: number | null }[])
    .reduce((sum, r) => sum + Math.max(0, r.allocated_slots ?? 0), 0);
  const shrinkError = packShrinkError({ newPackSlots: pack.slots, allocatedTotal });
  if (shrinkError) throw new Error(shrinkError);
  const { data, error } = await db
    .from("builder_orders")
    .update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("id", order.id)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await db
    .from("builder_accounts")
    .update({
      pack_tier: pack.tier,
      pack_slots: pack.slots,
      pack_price_dollars: pack.priceDollars,
      pack_active: true,
    })
    .eq("id", order.account_id);
  await logActivity(
    order.account_id,
    "pack_activated",
    `${pack.label} — ${pack.slots} / month pack activated — ${pack.slots} slots live (order #${order.id}, $${order.price_dollars} via Stripe)`,
  );
  return data as BuilderOrder;
}

/**
 * Payment verification keyed by the order's unguessable access token.
 * There is deliberately NO Stripe webhook: this checks the order's Checkout
 * session with Stripe directly, and fails honestly when it cannot.
 */
export async function verifyOrderPayment(
  orderId: number,
  accessToken: string,
): Promise<{ order: BuilderOrder; verified: boolean; detail: string }> {
  const db = builderDb();
  const { data } = await db
    .from("builder_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  const order = data as BuilderOrder | null;
  if (!order || order.access_token !== accessToken) {
    throw new Error("That payment link doesn't match this order.");
  }
  if (order.status === "paid") {
    return { order, verified: true, detail: "This order is already paid and active." };
  }
  const secret = env.stripe.secretKey;
  if (!secret || !order.stripe_session_id) {
    return {
      order,
      verified: false,
      detail:
        "Automatic payment verification isn't available for this order yet. PropertyPilot confirms payments manually — your pack activates as soon as the payment is confirmed.",
    };
  }
  const res = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${order.stripe_session_id}`,
    { headers: { Authorization: `Bearer ${secret}` } },
  );
  if (!res.ok) {
    return { order, verified: false, detail: "Stripe couldn't be reached to verify that payment. Try again shortly." };
  }
  const session = (await res.json()) as { payment_status?: string };
  if (session.payment_status === "paid") {
    const activated = await activateOrder(order);
    return { order: activated, verified: true, detail: "Payment confirmed with Stripe — your pack is live." };
  }
  return { order, verified: false, detail: "Stripe doesn't show that payment as completed yet." };
}

/* ------------------------------------------------------------------ */
/* Submissions                                                         */
/* ------------------------------------------------------------------ */

export interface ListingInput {
  address: string;
  city: string;
  state: string;
  zip: string;
  price: number | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  propertyType: string;
  yearBuilt: number | null;
  headline: string;
  description: string;
  /** Subdivision / community name, when the listing carries one. */
  community?: string;
  lotSize?: string;
  hoaFees?: string;
  parking?: string;
  pool?: string;
  keyFeatures?: string;
}

export function computePricing(input: { voiceAi: boolean; whiteLabel: boolean }) {
  const voiceAiDollars = input.voiceAi ? VOICE_AI_PRICE_DOLLARS : 0;
  const whiteLabelDollars = input.whiteLabel ? WHITE_LABEL_PRICE_DOLLARS : 0;
  return {
    baseDollars: TOUR_BASE_DOLLARS,
    whiteLabelDollars,
    voiceAiDollars,
    topUpDollars: 0,
    doneForYouDollars: 0,
    totalDollars: TOUR_BASE_DOLLARS + voiceAiDollars + whiteLabelDollars,
    hostingMonths: 12,
    includedRerollsPerRoom: 2,
    extraRerollDollars: 0,
  };
}

/** The GoHighLevel orders payload — same shape the Space sends. */
export function buildOrderPayload(input: {
  submissionId: number;
  account: BuilderAccount;
  packet: Record<string, unknown>;
  revision?: number;
}): Record<string, unknown> {
  const packet = input.packet;
  const listing = packet.listing as ListingInput;
  const agent = packet.agent as { name: string; email: string; phone: string; brokerage: string };
  const pricing = packet.pricing as { totalDollars: number };
  const pack = packet.pack as { label: string };
  const nameParts = (agent.name || "").trim().split(/\s+/);
  const payload: Record<string, unknown> = {
    event: "order_submitted",
    submission_id: input.submissionId,
    agent_first_name: nameParts[0] ?? "",
    agent_last_name: nameParts.slice(1).join(" "),
    agent_email: agent.email,
    agent_phone: agent.phone,
    brokerage: agent.brokerage,
    tags: ["propertypilot-order", listingTag(listing)],
    listing_address: listingAddressLine(listing),
    pack_label: pack.label,
    total_dollars: pricing.totalDollars,
    personal_subdomain: input.account.personal_subdomain,
    property_code:
      (packet.propertyCode as string | null | undefined) ??
      propertyCodeFromAddress(listing.address),
  };
  if (input.revision && input.revision > 0) {
    payload.is_revision = true;
    payload.revision = input.revision;
  }
  return payload;
}

export async function getSubmission(id: number): Promise<BuilderSubmission | null> {
  const { data } = await builderDb()
    .from("builder_submissions")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return (data as BuilderSubmission | null) ?? null;
}

/** Can this account see/manage this submission (own tours + brokerage seats)? */
export async function accountOwnsSubmission(
  account: BuilderAccount,
  submission: BuilderSubmission,
): Promise<boolean> {
  if (submission.account_id === account.id) return true;
  const { data } = await builderDb()
    .from("builder_accounts")
    .select("id")
    .eq("id", submission.account_id)
    .eq("parent_id", account.id)
    .maybeSingle();
  return Boolean(data);
}

export async function listMySubmissions(
  account: BuilderAccount,
): Promise<BuilderSubmission[]> {
  const owner = await packOwner(account);
  const ids = account.kind === "brokerage" || account.parent_id === null
    ? await packFamilyIds(owner)
    : [account.id];
  const { data } = await builderDb()
    .from("builder_submissions")
    .select("*")
    .in("account_id", ids)
    .order("created_at", { ascending: false });
  return (data ?? []) as BuilderSubmission[];
}

export async function listMyOrders(account: BuilderAccount): Promise<BuilderOrder[]> {
  const { data } = await builderDb()
    .from("builder_orders")
    .select("*")
    .eq("account_id", account.id)
    .order("created_at", { ascending: false });
  return (data ?? []) as BuilderOrder[];
}

/* ------------------------------------------------------------------ */
/* Leads                                                               */
/* ------------------------------------------------------------------ */

export async function listLeadsForAccount(
  account: BuilderAccount,
): Promise<BuilderLead[]> {
  const owner = await packOwner(account);
  const ids = await packFamilyIds(owner);
  const { data } = await builderDb()
    .from("builder_leads")
    .select("*")
    .in("account_id", ids)
    .order("created_at", { ascending: false });
  return (data ?? []) as BuilderLead[];
}

/** Find a submission whose listing address line matches a guestbook
    form's "property_visited" value (the walkthrough guestbook pre-fills
    it with "14108 Cypress Palm Court, Fort Myers, FL 33919"). */
export async function findSubmissionByPropertyVisited(
  propertyVisited: string,
): Promise<BuilderSubmission | null> {
  const wanted = propertyVisited.trim().toLowerCase();
  if (!wanted) return null;
  const { data } = await builderDb()
    .from("builder_submissions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  for (const row of (data ?? []) as BuilderSubmission[]) {
    const listing = row.packet.listing as ListingInput | undefined;
    if (listing && listingAddressLine(listing).toLowerCase() === wanted) return row;
  }
  return null;
}

export async function captureLead(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  source: string;
  submissionId?: number | null;
  subdomain?: string | null;
  /** Guestbook sign-ins arrive with the property they visited instead
      of a submission id — resolved to the listing here. */
  propertyVisited?: string | null;
}): Promise<BuilderLead> {
  const db = builderDb();
  let submission: BuilderSubmission | null = null;
  let account: BuilderAccount | null = null;
  if (!input.submissionId && input.propertyVisited) {
    submission = await findSubmissionByPropertyVisited(input.propertyVisited);
    if (submission) input = { ...input, submissionId: submission.id };
  }
  if (input.submissionId) {
    submission = await getSubmission(input.submissionId);
    if (submission) {
      const { data } = await db
        .from("builder_accounts")
        .select("*")
        .eq("id", submission.account_id)
        .maybeSingle();
      account = (data as BuilderAccount | null) ?? null;
    }
  } else if (input.subdomain) {
    const { data } = await db
      .from("builder_accounts")
      .select("*")
      .eq("personal_subdomain", input.subdomain.toLowerCase())
      .is("parent_id", null)
      .maybeSingle();
    account = (data as BuilderAccount | null) ?? null;
  }
  const listing = submission
    ? (submission.packet.listing as ListingInput)
    : null;
  const tag = listing ? listingTag(listing) : "";
  // The lead is saved FIRST — a failed webhook never loses a lead.
  const { data, error } = await db
    .from("builder_leads")
    .insert({
      account_id: account?.id ?? null,
      submission_id: submission?.id ?? null,
      first_name: input.firstName.trim(),
      last_name: input.lastName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      listing_tag: tag,
      source: input.source || "cta",
      ghl_status: "pending",
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  const lead = data as BuilderLead;
  const result = await postLeadToGhl({
    event: "buyer_lead",
    lead_id: lead.id,
    first_name: lead.first_name,
    last_name: lead.last_name,
    email: lead.email,
    phone: lead.phone,
    listing_tag: tag,
    listing_address: listing ? listingAddressLine(listing) : "",
    agent_email: account?.email ?? "",
    agent_phone: account?.phone ?? "",
    tags: ["propertypilot-lead", ...(tag ? [tag] : [])],
    source: lead.source,
  });
  await db
    .from("builder_leads")
    .update({ ghl_status: result.status, ghl_detail: result.detail })
    .eq("id", lead.id);
  return { ...lead, ghl_status: result.status, ghl_detail: result.detail };
}

/* ------------------------------------------------------------------ */
/* Voice AI (Carol) — property identification                          */
/* ------------------------------------------------------------------ */

/**
 * One identification record per Voice-AI-enabled active listing.
 *
 * Intended call flow for the phone voice agent (Carol), which lives in
 * GoHighLevel/ElevenLabs — this is the data half, exposed at
 * GET /api/builder/voice-listings:
 *   1. Carol asks which property the caller means.
 *   2. She fuzzy-matches the spoken address — street number + street
 *      name, or the community/subdivision name — against these records.
 *   3. She confirms the match back to the caller ("14108 Cypress Palm
 *      Court in The Palms at Cypress — is that the one?").
 *   4. On confirmation she loads that listing's knowledgeSource as her
 *      facts for the call.
 *   5. If there is no clean match, she falls back to the property code:
 *      the house number from the address ("What's the house number?").
 *      A shared house number is disambiguated by the street name in the
 *      confirm-back, by design.
 */
export interface VoiceAiListing {
  submissionId: number;
  propertyCode: string | null;
  address: string;
  streetAddress: string;
  city: string;
  state: string;
  zip: string;
  community: string | null;
  agentName: string;
  agentBrokerage: string;
  subdomain: string;
  knowledgeSource: string;
  /** The listing realtor's own showing calendar, so the voice side can
      book against it later: read open slots at the slots endpoint and
      create the booking at the bookings endpoint with source "carol". */
  calendar: {
    timezone: string;
    slotMinutes: number;
    notifyEnabled: boolean;
    slotsEndpoint: string;
    bookingEndpoint: string;
  } | null;
}

export async function listVoiceAiListings(): Promise<VoiceAiListing[]> {
  const db = builderDb();
  const { data } = await db
    .from("builder_submissions")
    .select("*")
    .eq("listing_status", "active")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as BuilderSubmission[];
  const out: VoiceAiListing[] = [];
  for (const row of rows) {
    const voiceAi = row.packet.voiceAi as
      | { included?: boolean; knowledgeSource?: string }
      | undefined;
    if (!voiceAi?.included) continue;
    const listing = row.packet.listing as ListingInput;
    const agent = row.packet.agent as { name: string; brokerage: string };
    const { data: accountRow } = await db
      .from("builder_accounts")
      .select("personal_subdomain")
      .eq("id", row.account_id)
      .maybeSingle();
    const { data: calendarRow } = await db
      .from("builder_calendars")
      .select("timezone, slot_minutes, notify_enabled")
      .eq("account_id", row.account_id)
      .maybeSingle();
    const calendar = calendarRow as {
      timezone: string;
      slot_minutes: number;
      notify_enabled: boolean;
    } | null;
    out.push({
      submissionId: row.id,
      propertyCode: row.property_code ?? propertyCodeFromAddress(listing.address),
      address: listingAddressLine(listing),
      streetAddress: listing.address,
      city: listing.city,
      state: listing.state,
      zip: listing.zip,
      community: listing.community ?? null,
      agentName: agent?.name ?? "",
      agentBrokerage: agent?.brokerage ?? "",
      subdomain:
        (accountRow as { personal_subdomain: string } | null)?.personal_subdomain ?? "",
      knowledgeSource: voiceAi.knowledgeSource ?? "",
      calendar: calendar
        ? {
            timezone: calendar.timezone,
            slotMinutes: calendar.slot_minutes,
            notifyEnabled: calendar.notify_enabled,
            slotsEndpoint: `/api/builder/bookings/slots?submissionId=${row.id}`,
            bookingEndpoint: "/api/builder/bookings",
          }
        : null,
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Email (Resend REST, best-effort — status is recorded on the packet) */
/* ------------------------------------------------------------------ */

export async function sendSubmissionEmails(input: {
  submission: BuilderSubmission;
  account: BuilderAccount;
}): Promise<string> {
  const key = env.resend.apiKey;
  const from = env.resend.fromEmail;
  const listing = input.submission.packet.listing as ListingInput;
  if (!key || !from) return "not_configured";
  const hostLine = hostPerformingLine(
    (input.submission.packet.host ?? {}) as {
      avatarName?: string;
      displayName?: string | null;
      presetName?: string | null;
      voiceMatchedHostName?: string | null;
    },
  );
  const subject = `Your PropertyPilot tour is in — ${listing.address} (submission #${input.submission.id})`;
  const text = `Hi ${input.account.name},\n\nYour tour for ${listingAddressLine(listing)} is in and queued for production.\nSubmission #${input.submission.id} · ${listing.address}${hostLine ? `\nYour host for this tour: ${hostLine}` : ""}\n\n— PropertyPilot`;
  try {
    const sends = await Promise.all([
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: input.account.email, subject, text }),
      }),
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: ADMIN_EMAIL,
          subject: `[PropertyPilot] New submission #${input.submission.id} — ${listing.address} (${input.account.name})`,
          text,
        }),
      }),
    ]);
    return sends.every((s) => s.ok) ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

export { VOICE_AI_INCLUDED_MINUTES };
