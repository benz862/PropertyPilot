import { env } from "@/lib/env";

import { logActivity, newToken } from "./auth";
import { listingAddressLine } from "./config";
import {
  builderDb,
  type BuilderAccount,
  type BuilderFollowupJob,
  type BuilderFollowupSetting,
  type BuilderLead,
  type BuilderSubmission,
  type FollowupTiming,
} from "./db";
import { applyEndCard } from "./endcard";
import { getSubmission, type ListingInput } from "./service";
import { nextZonedTime } from "./time";

/**
 * Personalised open-house follow-ups — the website half.
 *
 * Flow: a guestbook sign-in lands as a lead (POST /api/builder/leads,
 * source "guestbook") -> a follow-up job is created for that listing ->
 * the scheduled runner (/api/builder/followups/run, Vercel Cron every
 * 15 minutes, guarded by CRON_SECRET) generates the video with HeyGen
 * and emails the guest their watch page at the listing's chosen send
 * time.
 *
 * Honesty rules, enforced here:
 * - Without HEYGEN_API_KEY, jobs sit in "not_configured" — they are
 *   never fake-generated and never marked sent.
 * - The email only goes out once a real video URL exists, and the
 *   delivery outcome is recorded on the job either way.
 * - Public copy never promises a guest a video before generation and
 *   email are configured end to end.
 *
 * The video itself: the tour's chosen host (which may be the agent's
 * own uploaded photo/avatar) presents the home to the guest by name,
 * and it closes on the listing agent's contact card — name, brokerage,
 * phone — which is the tour's outro card. The composed script below
 * ends on that card, and the agent can preview the exact script, email
 * and (once generated) video from the guest's row in the dashboard.
 */

/** Send times are computed in the business's home timezone. */
export const FOLLOWUP_TIMEZONE = "America/New_York";
export const FOLLOWUP_TIMINGS: FollowupTiming[] = [
  "immediate",
  "same_evening",
  "next_morning",
];
/** Rough HeyGen cost estimate, labelled as an estimate wherever shown. */
const HEYGEN_EST_USD_PER_SECOND = 0.05;

export function heygenConfigured(): boolean {
  return Boolean(process.env.HEYGEN_API_KEY);
}

/* ------------------------------------------------------------------ */
/* Per-listing settings                                                */
/* ------------------------------------------------------------------ */

export async function getFollowupSetting(
  submissionId: number,
): Promise<{ enabled: boolean; sendTiming: FollowupTiming }> {
  const { data } = await builderDb()
    .from("builder_followup_settings")
    .select("*")
    .eq("submission_id", submissionId)
    .maybeSingle();
  const row = data as BuilderFollowupSetting | null;
  if (!row) return { enabled: true, sendTiming: "same_evening" };
  return { enabled: row.enabled, sendTiming: row.send_timing };
}

export async function updateFollowupSetting(
  submissionId: number,
  patch: { enabled?: boolean; sendTiming?: FollowupTiming },
): Promise<{ enabled: boolean; sendTiming: FollowupTiming }> {
  const current = await getFollowupSetting(submissionId);
  const next = {
    enabled: patch.enabled ?? current.enabled,
    sendTiming: patch.sendTiming ?? current.sendTiming,
  };
  const { error } = await builderDb()
    .from("builder_followup_settings")
    .upsert(
      {
        submission_id: submissionId,
        enabled: next.enabled,
        send_timing: next.sendTiming,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "submission_id" },
    );
  if (error) throw new Error(error.message);
  return next;
}

/** When the follow-up email should go out, per the listing's timing. */
export function computeSendAfter(timing: FollowupTiming, from = new Date()): Date {
  if (timing === "immediate") return from;
  if (timing === "same_evening") return nextZonedTime(FOLLOWUP_TIMEZONE, 19, 0, from);
  return nextZonedTime(FOLLOWUP_TIMEZONE, 9, 0, from);
}

/* ------------------------------------------------------------------ */
/* Script + email composition (stored on the job, so the agent can     */
/* preview exactly what the guest gets — no black box)                 */
/* ------------------------------------------------------------------ */

interface PacketAgent {
  name: string;
  email: string;
  phone: string;
  brokerage: string;
}

export function followupWatchUrl(subdomain: string, watchToken: string): string {
  // The watch page's real route is /members/<subdomain>/follow-up/<token>
  // on the main domain. The subdomain form (demo.propertypilot.app/
  // follow-up/<token>) 404s — it was the link in every follow-up email
  // until Jan 2 2027, when a live proof caught it. Use the route that
  // resolves.
  return `https://propertypilot.app/members/${subdomain}/follow-up/${watchToken}`;
}

/* Narration is always spelled out phonetically (Glenn's rule, Jan 2,
   2027): prices, measurements, addresses and phone numbers are written
   as spoken words in the SCRIPT, so no voice engine has to guess at
   digits. The email keeps normal digits — it is read, not narrated. */
const SMALL_WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight",
  "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen",
  "sixteen", "seventeen", "eighteen", "nineteen",
];
const TENS_WORDS = [
  "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy",
  "eighty", "ninety",
];

function intWords(n: number): string {
  if (n < 20) return SMALL_WORDS[n] ?? String(n);
  if (n < 100) {
    const rest = n % 10;
    return (TENS_WORDS[Math.floor(n / 10)] ?? "") + (rest ? `-${SMALL_WORDS[rest] ?? rest}` : "");
  }
  if (n < 1000) {
    const rest = n % 100;
    return `${SMALL_WORDS[Math.floor(n / 100)] ?? ""} hundred` + (rest ? ` ${intWords(rest)}` : "");
  }
  const rest = n % 1000;
  return `${intWords(Math.floor(n / 1000))} thousand` + (rest ? ` ${intWords(rest)}` : "");
}

/** "2,486" -> "two thousand four hundred eighty-six"; "3.5" -> "three and a half" */
function spokenNumber(value: string | number): string {
  const raw = String(value).replace(/,/g, "").trim();
  const num = Number(raw);
  if (!Number.isFinite(num)) return raw;
  if (Number.isInteger(num)) return intWords(num);
  const whole = Math.floor(num);
  const frac = Math.round((num - whole) * 10);
  if (frac === 5) return `${intWords(whole)} and a half`;
  return `${intWords(whole)} point ${intWords(frac)}`;
}

/** House number is spoken DIGIT BY DIGIT (Glenn, Jan 2, 2027: nobody
 * says "fourteen thousand one hundred eight" for 14108 — it's "one
 * four one zero eight"); the ZIP is dropped (nobody narrates it). */
function spokenAddress(address: string): string {
  const noZip = address.replace(/,?\s*\d{5}(-\d{4})?\s*$/, "");
  return noZip.replace(/^\s*(\d[\d,]*)\s+/, (_m, num: string) => {
    const digits = num.replace(/\D/g, "").split("").map((d) => SMALL_WORDS[Number(d)] ?? d);
    return `${digits.join(" ")} `;
  });
}

/** "(239) 372-5111" -> "two three nine, three seven two, five one one one" */
function spokenPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  if (digits.length !== 10) return phone;
  const word = (d: string) => SMALL_WORDS[Number(d)];
  const group = (s: string) => s.split("").map(word).join(" ");
  return `${group(digits.slice(0, 3))}, ${group(digits.slice(3, 6))}, ${group(digits.slice(6))}`;
}

/** "bombdon@gmail.com" -> "bombdon at gmail dot com" */
function spokenEmail(email: string): string {
  return email.trim().replace(/\s*@\s*/, " at ").replace(/\./g, " dot ");
}

/**
 * The follow-up is a THANK-YOU note, not a second sales pitch (Glenn,
 * Jan 2, 2027): the guest has already been inside the home, so no
 * specs, no feature list. The host introduces herself as speaking on
 * behalf of the realtor, thanks the guest, and gives the phone number
 * AND email — both also shown on the video's end card (the realtor's
 * own logo when the tour is white-labelled, PropertyPilot's otherwise).
 */
export function composeFollowupScript(input: {
  guestFirstName: string;
  listing: ListingInput;
  agent: PacketAgent;
  hostName: string;
}): string {
  const { listing, agent } = input;
  const first = input.guestFirstName.trim() || "there";
  return (
    `Hi ${first}, I'm ${input.hostName}, on behalf of ${agent.name}, the realtor for ${agent.brokerage}. ` +
    `Thank you so much for coming by ${spokenAddress(listing.address)} today. ` +
    `If there's anything we can do for you, please give us a call at ${spokenPhone(agent.phone)}, ` +
    `or email us at ${spokenEmail(agent.email)}. ` +
    `Thanks again for stopping by, ${first}.`
  );
}

export function composeFollowupEmail(input: {
  guestFirstName: string;
  listing: ListingInput;
  agent: PacketAgent;
  watchUrl: string;
}): { subject: string; body: string } {
  const { listing, agent } = input;
  const first = input.guestFirstName.trim() || "there";
  return {
    subject: `Your personal video for ${listing.address}`,
    body:
      `Hi ${first},\n\n` +
      `Thanks for visiting ${listingAddressLine(listing)} today. ` +
      `${agent.name} (${agent.brokerage}) recorded a short personal video of the home for you:\n\n` +
      `${input.watchUrl}\n\n` +
      `Want a private showing? Call or text ${agent.phone}.\n\n` +
      `— ${agent.name}, ${agent.brokerage}`,
  };
}

/* ------------------------------------------------------------------ */
/* Job creation (called when a guestbook lead is captured)             */
/* ------------------------------------------------------------------ */

export async function createFollowupJobForLead(input: {
  lead: BuilderLead;
  submission: BuilderSubmission;
  account: BuilderAccount;
}): Promise<BuilderFollowupJob | null> {
  const { lead, submission, account } = input;
  const setting = await getFollowupSetting(submission.id);
  if (!setting.enabled) return null;
  const db = builderDb();
  if (lead.id) {
    const { data: existing } = await db
      .from("builder_followup_jobs")
      .select("*")
      .eq("lead_id", lead.id)
      .maybeSingle();
    if (existing) return existing as BuilderFollowupJob;
  }
  const listing = submission.packet.listing as ListingInput;
  const agent = submission.packet.agent as PacketAgent;
  const host = submission.packet.host as { avatarName?: string } | undefined;
  const watchToken = newToken();
  const watchUrl = followupWatchUrl(account.personal_subdomain, watchToken);
  const email = composeFollowupEmail({
    guestFirstName: lead.first_name,
    listing,
    agent,
    watchUrl,
  });
  const { data, error } = await db
    .from("builder_followup_jobs")
    .insert({
      lead_id: lead.id,
      submission_id: submission.id,
      account_id: account.id,
      guest_first_name: lead.first_name,
      guest_last_name: lead.last_name,
      guest_email: lead.email,
      guest_phone: lead.phone,
      status: heygenConfigured() ? "queued" : "not_configured",
      watch_token: watchToken,
      script: composeFollowupScript({
        guestFirstName: lead.first_name,
        listing,
        agent,
        hostName: host?.avatarName || "your host",
      }),
      email_subject: email.subject,
      email_body: email.body,
      send_after: computeSendAfter(setting.sendTiming).toISOString(),
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await logActivity(
    account.id,
    "followup_queued",
    `Follow-up for ${lead.first_name} ${lead.last_name} — ${listing.address} (job #${(data as BuilderFollowupJob).id})`,
  );
  return data as BuilderFollowupJob;
}

/** Plain-words status for the dashboard dots: green only when the
    welcome email really went out; amber while anything is waiting;
    red when it failed (the reason rides on the job). */
export function followupStatusDisplay(
  job: BuilderFollowupJob | null,
): { dotClass: string; label: string } {
  if (!job) return { dotClass: "bg-muted-foreground", label: "No follow-up video" };
  switch (job.status) {
    case "sent":
      return { dotClass: "bg-green-500", label: "Welcome email sent" };
    case "failed":
      return { dotClass: "bg-red-500", label: `Failed — ${job.failure_reason || "see job detail"}` };
    case "ready":
      return { dotClass: "bg-amber-500", label: "Video ready — email goes at the scheduled time" };
    case "generating":
      return { dotClass: "bg-amber-500", label: "Video generating" };
    case "queued":
      return { dotClass: "bg-amber-500", label: "Queued for generation" };
    case "not_configured":
      return { dotClass: "bg-amber-500", label: "Waiting — generation isn't switched on yet" };
  }
}

/* ------------------------------------------------------------------ */
/* Queries for the dashboard / admin / watch page                      */
/* ------------------------------------------------------------------ */

export async function listFollowupJobsForSubmission(
  submissionId: number,
): Promise<BuilderFollowupJob[]> {
  const { data } = await builderDb()
    .from("builder_followup_jobs")
    .select("*")
    .eq("submission_id", submissionId)
    .order("created_at", { ascending: false });
  return (data ?? []) as BuilderFollowupJob[];
}

export async function listAllFollowupJobs(limit = 100): Promise<BuilderFollowupJob[]> {
  const { data } = await builderDb()
    .from("builder_followup_jobs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as BuilderFollowupJob[];
}

export async function followupCountsBySubmission(
  submissionIds: number[],
): Promise<Map<number, { total: number; sent: number; waiting: number; failed: number }>> {
  const out = new Map<number, { total: number; sent: number; waiting: number; failed: number }>();
  if (submissionIds.length === 0) return out;
  const { data } = await builderDb()
    .from("builder_followup_jobs")
    .select("submission_id, status")
    .in("submission_id", submissionIds);
  for (const row of (data ?? []) as { submission_id: number; status: string }[]) {
    const entry = out.get(row.submission_id) ?? { total: 0, sent: 0, waiting: 0, failed: 0 };
    entry.total += 1;
    if (row.status === "sent") entry.sent += 1;
    else if (row.status === "failed") entry.failed += 1;
    else entry.waiting += 1;
    out.set(row.submission_id, entry);
  }
  return out;
}

export async function followupJobsByLead(
  leadIds: number[],
): Promise<Map<number, BuilderFollowupJob>> {
  const out = new Map<number, BuilderFollowupJob>();
  if (leadIds.length === 0) return out;
  const { data } = await builderDb()
    .from("builder_followup_jobs")
    .select("*")
    .in("lead_id", leadIds);
  for (const job of (data ?? []) as BuilderFollowupJob[]) {
    if (job.lead_id) out.set(job.lead_id, job);
  }
  return out;
}

export async function getFollowupWatchData(
  watchToken: string,
): Promise<{
  job: BuilderFollowupJob;
  submission: BuilderSubmission;
  account: BuilderAccount;
} | null> {
  const db = builderDb();
  const { data } = await db
    .from("builder_followup_jobs")
    .select("*")
    .eq("watch_token", watchToken)
    .maybeSingle();
  const job = data as BuilderFollowupJob | null;
  if (!job) return null;
  const submission = await getSubmission(job.submission_id);
  if (!submission) return null;
  const { data: accountRow } = await db
    .from("builder_accounts")
    .select("*")
    .eq("id", submission.account_id)
    .maybeSingle();
  if (!accountRow) return null;
  return { job, submission, account: accountRow as BuilderAccount };
}

/* ------------------------------------------------------------------ */
/* HeyGen generation (behind HEYGEN_API_KEY — never faked)             */
/* ------------------------------------------------------------------ */

/**
 * Preset host -> HeyGen avatar + matched voice (HeyGen v3).
 *
 * A realtor may pick a different host per property, so the follow-up
 * video for a listing is generated with THAT tour's host and the voice
 * matched to it (each avatar's own default voice), not one global
 * avatar. Keyed by the builder's preset host id (config.ts HOSTS);
 * avatar ids / voice ids are real entries from the HeyGen account.
 * Hosts without an entry here (and custom agent-photo hosts) fall back
 * to the HEYGEN_AVATAR_ID / HEYGEN_VOICE_ID env pair.
 */
const HOST_HEYGEN: Record<string, { avatarId: string; voiceId: string; avatarName: string }> = {
  // Maya — "Warm, polished, confident" -> HeyGen "Maya"
  maya: { avatarId: "74dd6e182f0d415ab740c1097d49304b", voiceId: "PRIrTq8BsZXJnFV4mUD2", avatarName: "Maya" },
  // Daniel — "Steady, friendly, assured" -> HeyGen "Daniel"
  daniel: { avatarId: "d28c74da0f674f309ecce684f42d4387", voiceId: "0c23804af39a4946ac6fda42bfff2738", avatarName: "Daniel" },
  // Sofia — "Bright, elegant, welcoming" -> HeyGen "Sofia"
  sofia: { avatarId: "fe563971fd2d438e957372dac9e2be8c", voiceId: "5d31a5baae384ddf8b1aee12006a34ca", avatarName: "Sofia" },
  // Robert — "Calm, seasoned, trustworthy" -> HeyGen "George" (no "Robert" avatar in the account)
  robert: { avatarId: "24442275d0014be2827c16af9a1ab89c", voiceId: "c69301f2e6b340449ba89a667fd90684", avatarName: "George" },
  // Priya — "Crisp, warm, professional" -> HeyGen "Priya"
  priya: { avatarId: "b708f113a2a141b78289cc4a01e30ff9", voiceId: "86cdb724e17541f6bc77155beaca681e", avatarName: "Priya" },
  // Arjun — "Energetic, clear, upbeat" -> HeyGen "Aditya" (no "Arjun" avatar in the account)
  arjun: { avatarId: "Aditya_public_4", voiceId: "09c3d65e44e247dd8b78a97a903feb58", avatarName: "Aditya" },
  // Jasmine — "Relaxed, personable, natural" -> HeyGen "Annie" (no "Jasmine" avatar in the account)
  jasmine: { avatarId: "eec86a3c76be47dc840efcbd3b5ce7ca", voiceId: "330290724a1b470fb63153f34d4c0183", avatarName: "Annie" },
  // Marcus — "Confident, smooth, engaging" -> HeyGen "Marcus"
  marcus: { avatarId: "b45f91a7e4264416b4f4ec9b48f2a16e", voiceId: "50d98873b52e4464ac35987d9b4774da", avatarName: "Marcus" },
  // Mei-Lin — "Gentle, precise, gracious" -> HeyGen "Meilin"
  "mei-lin": { avatarId: "f7af57d29abd4254a1e43441ec16ce40", voiceId: "1ec2a85e206d4748a3b795696f664ee9", avatarName: "Meilin" },
  // Kenji — "Composed, clear, courteous" -> HeyGen "Kenji"
  kenji: { avatarId: "eda08029feeb49e6838630256823a23a", voiceId: "76d38d2180e74bf29baf916be2578bac", avatarName: "Kenji" },
};

async function heygenStart(
  job: BuilderFollowupJob,
  submission: BuilderSubmission,
): Promise<{ videoId: string } | { error: string }> {
  const key = process.env.HEYGEN_API_KEY;
  if (!key) return { error: "HEYGEN_API_KEY is not configured." };
  const host = submission.packet.host as
    | { avatarKind?: string; avatarId?: string | null; avatarName?: string }
    | undefined;
  // The tour's own host wins: a mapped preset host uses its HeyGen
  // avatar + matched voice. Custom hosts (the agent's own photo) and
  // unmapped presets fall back to the env-configured pair.
  const mapped =
    host?.avatarKind === "preset"
      ? (HOST_HEYGEN[host.avatarId ?? ""] ??
        HOST_HEYGEN[(host.avatarName ?? "").toLowerCase().replace(/\s+/g, "-")] ??
        null)
      : null;
  const avatarId = mapped?.avatarId ?? process.env.HEYGEN_AVATAR_ID ?? null;
  if (!avatarId) {
    return {
      error:
        host?.avatarKind === "custom"
          ? "The tour's host is the agent's own photo, which has no HeyGen avatar mapping yet — set HEYGEN_AVATAR_ID to generate."
          : `Preset host ${host?.avatarName ?? ""} has no HeyGen avatar mapping configured — set HEYGEN_AVATAR_ID to generate.`,
    };
  }
  const voiceId = mapped?.voiceId ?? process.env.HEYGEN_VOICE_ID ?? null;
  if (!voiceId) {
    return { error: "No HeyGen voice is configured — set HEYGEN_VOICE_ID to generate." };
  }
  const listing = submission.packet.listing as ListingInput | undefined;
  const address = listing ? listingAddressLine(listing) : "";
  try {
    const res = await fetch("https://api.heygen.com/v3/videos", {
      method: "POST",
      headers: { "X-Api-Key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "avatar",
        avatar_id: avatarId,
        script: job.script,
        voice_id: voiceId,
        aspect_ratio: "9:16",
        resolution: "720p",
        title: `PropertyPilot follow-up — ${address || `job ${job.id}`}`,
      }),
    });
    const json = (await res.json()) as {
      data?: { id?: string };
      error?: { message?: string } | string;
    };
    const videoId = json.data?.id;
    if (!res.ok || !videoId) {
      const message =
        typeof json.error === "string" ? json.error : (json.error?.message ?? `HTTP ${res.status}`);
      return { error: `HeyGen refused the generation: ${message}` };
    }
    return { videoId };
  } catch (err) {
    return { error: `HeyGen could not be reached: ${err instanceof Error ? err.message : "network error"}` };
  }
}

async function heygenPoll(
  videoId: string,
): Promise<
  | { state: "pending" }
  | { state: "completed"; videoUrl: string; durationSeconds: number | null }
  | { state: "failed"; error: string }
> {
  const key = process.env.HEYGEN_API_KEY;
  if (!key) return { state: "failed", error: "HEYGEN_API_KEY is not configured." };
  try {
    const res = await fetch(
      `https://api.heygen.com/v3/videos/${encodeURIComponent(videoId)}`,
      { headers: { "X-Api-Key": key } },
    );
    const json = (await res.json()) as {
      data?: {
        status?: string;
        video_url?: string;
        duration?: number;
        error?: { message?: string } | string;
      };
    };
    const status = json.data?.status ?? "";
    if (status === "completed") {
      return {
        state: "completed",
        videoUrl: json.data?.video_url ?? "",
        durationSeconds: typeof json.data?.duration === "number" ? json.data.duration : null,
      };
    }
    if (status === "failed") {
      const message =
        typeof json.data?.error === "string"
          ? json.data.error
          : (json.data?.error?.message ?? "HeyGen reported the generation failed.");
      return { state: "failed", error: message };
    }
    // pending / queued / processing (or anything not yet terminal)
    return { state: "pending" };
  } catch (err) {
    return {
      state: "failed",
      error: `HeyGen status check failed: ${err instanceof Error ? err.message : "network error"}`,
    };
  }
}

/* ------------------------------------------------------------------ */
/* Delivery — GoHighLevel webhook when GHL_FOLLOWUP_WEBHOOK_URL is     */
/* set (leads already flow there; a GHL workflow sends the guest the   */
/* watch link), otherwise Resend — the site's existing mail path.      */
/* ------------------------------------------------------------------ */

async function sendFollowupViaGhl(
  job: BuilderFollowupJob,
  webhookUrl: string,
): Promise<{ status: string; detail: string }> {
  if (!job.guest_email) return { status: "failed", detail: "The guest left no email address." };
  try {
    const submission = await getSubmission(job.submission_id);
    if (!submission) return { status: "failed", detail: "The tour no longer exists." };
    const { data: accountRow } = await builderDb()
      .from("builder_accounts")
      .select("*")
      .eq("id", submission.account_id)
      .maybeSingle();
    const account = accountRow as BuilderAccount | null;
    if (!account) return { status: "failed", detail: "The listing account no longer exists." };
    const listing = submission.packet.listing as ListingInput;
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "followup_ready",
        guest: {
          firstName: job.guest_first_name,
          lastName: job.guest_last_name,
          email: job.guest_email,
          phone: job.guest_phone,
        },
        leadId: job.lead_id,
        submissionId: job.submission_id,
        listingAddress: listingAddressLine(listing),
        watchUrl: followupWatchUrl(account.personal_subdomain, job.watch_token),
        videoUrl: job.video_url,
        realtorName: account.name,
        realtorEmail: account.email,
      }),
    });
    return res.ok
      ? { status: "sent", detail: "Follow-up handed to GoHighLevel (webhook accepted)." }
      : { status: "failed", detail: `GoHighLevel webhook answered HTTP ${res.status}.` };
  } catch (err) {
    return {
      status: "failed",
      detail: `GoHighLevel hand-off failed: ${err instanceof Error ? err.message : "network error"}`,
    };
  }
}

async function sendFollowupEmail(
  job: BuilderFollowupJob,
): Promise<{ status: string; detail: string }> {
  const ghlWebhookUrl = process.env.GHL_FOLLOWUP_WEBHOOK_URL;
  if (ghlWebhookUrl) return sendFollowupViaGhl(job, ghlWebhookUrl);
  const key = env.resend.apiKey;
  const from = env.resend.fromEmail;
  if (!key || !from) return { status: "not_configured", detail: "Resend is not configured." };
  if (!job.guest_email) return { status: "failed", detail: "The guest left no email address." };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: job.guest_email,
        subject: job.email_subject,
        text: job.email_body,
      }),
    });
    return res.ok
      ? { status: "sent", detail: "Email accepted by Resend." }
      : { status: "failed", detail: `Resend answered HTTP ${res.status}.` };
  } catch (err) {
    return {
      status: "failed",
      detail: `Email send failed: ${err instanceof Error ? err.message : "network error"}`,
    };
  }
}

/* ------------------------------------------------------------------ */
/* The scheduled runner                                                */
/* ------------------------------------------------------------------ */

async function updateJob(
  id: number,
  patch: Partial<BuilderFollowupJob>,
): Promise<void> {
  await builderDb()
    .from("builder_followup_jobs")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);
}

/**
 * One processing pass, called by /api/builder/followups/run (Vercel
 * Cron every 15 minutes; CRON_SECRET guards it):
 *   not_configured -> queued   (once HeyGen is configured)
 *   queued         -> generating / failed   (HeyGen start)
 *   generating     -> ready / failed        (HeyGen poll; cost estimate recorded;
 *                                            on completion the end card is appended
 *                                            best-effort before the job goes ready)
 *   ready + send time reached -> sent       (email via Resend; outcome recorded)
 */
export async function runFollowupJobs(): Promise<{
  promoted: number;
  started: number;
  readied: number;
  sent: number;
  failed: number;
}> {
  const db = builderDb();
  const counts = { promoted: 0, started: 0, readied: 0, sent: 0, failed: 0 };
  const now = new Date();

  if (heygenConfigured()) {
    const { data } = await db
      .from("builder_followup_jobs")
      .select("*")
      .eq("status", "not_configured")
      .limit(50);
    for (const job of (data ?? []) as BuilderFollowupJob[]) {
      await updateJob(job.id, { status: "queued" });
      counts.promoted += 1;
    }
  }

  // Manual video mode (Glenn, Jan 2 2027): HeyGen is not used for
  // production follow-ups — the videos are produced on Higgsfield by
  // Wallace. With FOLLOWUP_VIDEO_MODE=manual the runner leaves queued
  // jobs untouched (no HeyGen start, no failure) until a finished
  // video is attached by setting the job's heygen_video_id to
  // "manual:<videoUrl>" and its status to "generating"; the poll step
  // below then treats it as completed and the normal end-card + email
  // flow takes over.
  const manualVideo = process.env.FOLLOWUP_VIDEO_MODE === "manual";

  const { data: queued } = await db
    .from("builder_followup_jobs")
    .select("*")
    .eq("status", "queued")
    .limit(20);
  for (const job of manualVideo ? [] : ((queued ?? []) as BuilderFollowupJob[])) {
    const submission = await getSubmission(job.submission_id);
    if (!submission) {
      await updateJob(job.id, { status: "failed", failure_reason: "The tour no longer exists." });
      counts.failed += 1;
      continue;
    }
    const started = await heygenStart(job, submission);
    if ("videoId" in started) {
      await updateJob(job.id, { status: "generating", heygen_video_id: started.videoId });
      counts.started += 1;
    } else {
      await updateJob(job.id, { status: "failed", failure_reason: started.error });
      counts.failed += 1;
    }
  }

  const { data: generating } = await db
    .from("builder_followup_jobs")
    .select("*")
    .eq("status", "generating")
    .limit(20);
  for (const job of (generating ?? []) as BuilderFollowupJob[]) {
    if (!job.heygen_video_id) continue;
    // A "manual:" video id means Wallace produced the video himself
    // (Higgsfield) and attached its URL — it is already complete.
    const polled = job.heygen_video_id.startsWith("manual:")
      ? {
          state: "completed" as const,
          videoUrl: job.heygen_video_id.slice("manual:".length),
          durationSeconds: null,
        }
      : await heygenPoll(job.heygen_video_id);
    if (polled.state === "completed") {
      // End card (Glenn, Jan 2 2027): every follow-up video ends with
      // the agent's 5-second contact card baked into the MP4. Best
      // effort — any failure keeps the raw video URL, records why on
      // the job, and never blocks the follow-up email.
      let videoUrl = polled.videoUrl;
      let cardNote: string | null = null;
      const submission = await getSubmission(job.submission_id);
      if (submission) {
        try {
          videoUrl = await applyEndCard({
            jobId: job.id,
            videoUrl: polled.videoUrl,
            submission,
          });
        } catch (err) {
          cardNote = `End card skipped: ${err instanceof Error ? err.message : "unknown error"}`;
        }
      }
      await updateJob(job.id, {
        status: "ready",
        video_url: videoUrl,
        cost_cents:
          polled.durationSeconds != null
            ? Math.round(polled.durationSeconds * HEYGEN_EST_USD_PER_SECOND * 100)
            : null,
        ...(cardNote ? { email_detail: cardNote } : {}),
      });
      counts.readied += 1;
    } else if (polled.state === "failed") {
      await updateJob(job.id, { status: "failed", failure_reason: polled.error });
      counts.failed += 1;
    }
  }

  const { data: ready } = await db
    .from("builder_followup_jobs")
    .select("*")
    .eq("status", "ready")
    .limit(50);
  for (const job of (ready ?? []) as BuilderFollowupJob[]) {
    if (job.send_after && new Date(job.send_after).getTime() > now.getTime()) continue;
    if (!job.video_url) continue;
    const result = await sendFollowupEmail(job);
    // Preserve anything already recorded on the job (e.g. an end-card
    // note from the ready transition) — append the delivery outcome
    // instead of erasing it.
    const detail = job.email_detail
      ? `${job.email_detail} | ${result.detail}`
      : result.detail;
    if (result.status === "sent") {
      await updateJob(job.id, {
        status: "sent",
        email_status: "sent",
        email_detail: detail,
        sent_at: now.toISOString(),
      });
      counts.sent += 1;
    } else {
      // Stays "ready" so the next pass retries; the outcome is recorded.
      await updateJob(job.id, { email_status: result.status, email_detail: detail });
    }
  }

  return counts;
}
