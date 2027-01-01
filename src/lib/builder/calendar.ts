import { env } from "@/lib/env";

import { logActivity } from "./auth";
import { listingAddressLine } from "./config";
import {
  builderDb,
  type BuilderAccount,
  type BuilderBooking,
  type BuilderCalendar,
  type BuilderSubmission,
  type CalendarAvailability,
  type DayAvailability,
} from "./db";
import { captureLead, getSubmission, type ListingInput } from "./service";
import { utcForZonedWallTime, zonedParts } from "./time";

/**
 * Per-realtor showing calendars.
 *
 * Every member account owns exactly one calendar, created with the
 * account (and created on read for any account that predates this).
 * Defaults match the shared GoHighLevel "PropertyPilot Showings"
 * calendar: Monday–Saturday, 9 AM–6 PM, 30-minute slots, in the
 * account's timezone. The realtor edits availability, slot length,
 * timezone and the notification toggle in /builder/settings.
 *
 * A tour page's "Book your private showing" books onto THAT listing's
 * realtor's calendar: the buyer picks an open slot, the booking is
 * saved against the listing + realtor, double-booking is prevented
 * (overlap check + a partial unique index in the migration), and the
 * buyer becomes a lead on the listing in the same lead store as the
 * guestbook/CTA captures.
 *
 * Notifications: on booking, cancellation and reschedule, the realtor
 * immediately gets an email (property, date/time, buyer name + contact,
 * dashboard link) and the buyer gets a confirmation — via Resend, the
 * site's mail path. Each side's delivery outcome is recorded on the
 * booking. The per-realtor toggle (default ON) gates the realtor email;
 * the buyer's confirmation always goes.
 *
 * Carol tie-in (data readiness only): the same createBooking() below is
 * what a phone booking uses — POST /api/builder/bookings accepts
 * source "carol", and GET /api/builder/voice-listings carries each
 * listing's calendar summary next to its identification record
 * (address + house number). The voice call flow itself lives in
 * GoHighLevel/ElevenLabs, not here.
 */

export const DEFAULT_TIMEZONE = "America/New_York";
export const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export function defaultAvailability(): CalendarAvailability {
  const day: DayAvailability = { start: "09:00", end: "18:00" };
  return {
    mon: { ...day },
    tue: { ...day },
    wed: { ...day },
    thu: { ...day },
    fri: { ...day },
    sat: { ...day },
    sun: null,
  };
}

/* ------------------------------------------------------------------ */
/* Calendar lifecycle                                                  */
/* ------------------------------------------------------------------ */

export async function ensureCalendar(accountId: number): Promise<BuilderCalendar> {
  const db = builderDb();
  const { data } = await db
    .from("builder_calendars")
    .select("*")
    .eq("account_id", accountId)
    .maybeSingle();
  if (data) return data as BuilderCalendar;
  const { data: created, error } = await db
    .from("builder_calendars")
    .insert({
      account_id: accountId,
      timezone: DEFAULT_TIMEZONE,
      slot_minutes: 30,
      availability: defaultAvailability(),
      notify_enabled: true,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return created as BuilderCalendar;
}

export async function updateCalendarSettings(
  accountId: number,
  patch: {
    availability?: CalendarAvailability;
    slotMinutes?: number;
    timezone?: string;
    notifyEnabled?: boolean;
  },
): Promise<BuilderCalendar> {
  const calendar = await ensureCalendar(accountId);
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.availability) update.availability = patch.availability;
  if (patch.slotMinutes) update.slot_minutes = patch.slotMinutes;
  if (patch.timezone) update.timezone = patch.timezone;
  if (typeof patch.notifyEnabled === "boolean") update.notify_enabled = patch.notifyEnabled;
  const { data, error } = await builderDb()
    .from("builder_calendars")
    .update(update)
    .eq("id", calendar.id)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as BuilderCalendar;
}

/* ------------------------------------------------------------------ */
/* Slot computation                                                    */
/* ------------------------------------------------------------------ */

export interface OpenDay {
  date: string; // "2027-01-05" in the calendar's timezone
  weekday: string; // "mon"
  slots: { startsAt: string; endsAt: string; label: string }[];
}

function parseHm(hm: string): { hour: number; minute: number } {
  const [h, m] = hm.split(":").map((x) => Number(x));
  return { hour: h ?? 0, minute: m ?? 0 };
}

function formatSlotLabel(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export async function listOpenDays(
  calendar: BuilderCalendar,
  daysAhead = 14,
  from = new Date(),
): Promise<OpenDay[]> {
  const db = builderDb();
  const horizon = new Date(from.getTime() + (daysAhead + 1) * 24 * 60 * 60 * 1000);
  const { data } = await db
    .from("builder_bookings")
    .select("starts_at, ends_at")
    .eq("calendar_id", calendar.id)
    .eq("status", "booked")
    .gte("starts_at", from.toISOString())
    .lte("starts_at", horizon.toISOString());
  const taken = ((data ?? []) as { starts_at: string; ends_at: string }[]).map((b) => ({
    start: new Date(b.starts_at).getTime(),
    end: new Date(b.ends_at).getTime(),
  }));

  const today = zonedParts(from, calendar.timezone);
  const out: OpenDay[] = [];
  for (let offset = 0; offset < daysAhead; offset++) {
    const dayDate = new Date(Date.UTC(today.year, today.month - 1, today.day + offset));
    const year = dayDate.getUTCFullYear();
    const month = dayDate.getUTCMonth() + 1;
    const day = dayDate.getUTCDate();
    const weekday = WEEKDAY_KEYS[dayDate.getUTCDay()] ?? "sun";
    const avail = calendar.availability[weekday];
    const dateLabel = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (!avail) {
      out.push({ date: dateLabel, weekday, slots: [] });
      continue;
    }
    const start = parseHm(avail.start);
    const end = parseHm(avail.end);
    const endMinutes = end.hour * 60 + end.minute;
    const slots: OpenDay["slots"] = [];
    for (
      let mins = start.hour * 60 + start.minute;
      mins + calendar.slot_minutes <= endMinutes;
      mins += calendar.slot_minutes
    ) {
      const slotStart = utcForZonedWallTime(
        calendar.timezone,
        year,
        month,
        day,
        Math.floor(mins / 60),
        mins % 60,
      );
      const slotEnd = new Date(slotStart.getTime() + calendar.slot_minutes * 60 * 1000);
      if (slotStart.getTime() <= from.getTime()) continue;
      const overlaps = taken.some(
        (b) => slotStart.getTime() < b.end && slotEnd.getTime() > b.start,
      );
      if (overlaps) continue;
      slots.push({
        startsAt: slotStart.toISOString(),
        endsAt: slotEnd.toISOString(),
        label: formatSlotLabel(slotStart, calendar.timezone),
      });
    }
    out.push({ date: dateLabel, weekday, slots });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Notifications (Resend — recorded on the booking)                    */
/* ------------------------------------------------------------------ */

interface NotifyOutcome {
  status: string;
  detail: string;
}

async function sendMail(to: string, subject: string, text: string): Promise<NotifyOutcome> {
  const key = env.resend.apiKey;
  const from = env.resend.fromEmail;
  if (!key || !from) return { status: "not_configured", detail: "Resend is not configured." };
  if (!to) return { status: "failed", detail: "No email address on file." };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, text }),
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

function formatWhen(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

async function notifyParties(
  booking: BuilderBooking,
  submission: BuilderSubmission,
  account: BuilderAccount,
  calendar: BuilderCalendar,
  kind: "booked" | "cancelled" | "rescheduled",
): Promise<void> {
  const listing = submission.packet.listing as ListingInput;
  const address = listingAddressLine(listing);
  const when = formatWhen(booking.starts_at, calendar.timezone);
  const buyerName = `${booking.buyer_first_name} ${booking.buyer_last_name}`.trim();
  const dashboardLink = "https://propertypilot.app/builder/calendar";

  let realtor: NotifyOutcome = { status: "skipped", detail: "Realtor notifications are off." };
  if (calendar.notify_enabled) {
    const subject =
      kind === "booked"
        ? `New showing booked — ${address}`
        : kind === "cancelled"
          ? `Showing cancelled — ${address}`
          : `Showing rescheduled — ${address}`;
    const text =
      kind === "booked"
        ? `A private showing was just booked on your calendar.\n\nProperty: ${address}\nWhen: ${when}\nBuyer: ${buyerName}\nEmail: ${booking.buyer_email}\nPhone: ${booking.buyer_phone}\n\nManage it here: ${dashboardLink}`
        : kind === "cancelled"
          ? `A showing on your calendar was cancelled.\n\nProperty: ${address}\nWas: ${when}\nBuyer: ${buyerName} (${booking.buyer_email}, ${booking.buyer_phone})\n\nYour calendar: ${dashboardLink}`
          : `A showing on your calendar was rescheduled.\n\nProperty: ${address}\nNew time: ${when}\nBuyer: ${buyerName} (${booking.buyer_email}, ${booking.buyer_phone})\n\nYour calendar: ${dashboardLink}`;
    realtor = await sendMail(account.email, subject, text);
  }

  const buyerSubject =
    kind === "booked"
      ? `Your showing is booked — ${address}`
      : kind === "cancelled"
        ? `Your showing was cancelled — ${address}`
        : `Your showing was rescheduled — ${address}`;
  const buyerText =
    kind === "booked"
      ? `Hi ${booking.buyer_first_name || "there"},\n\nYour private showing is booked.\n\nProperty: ${address}\nWhen: ${when}\nYour host: ${account.name}${account.brokerage ? `, ${account.brokerage}` : ""}${account.phone ? ` — ${account.phone}` : ""}\n\nNeed to change it? Call or text ${account.phone || account.email}.`
      : kind === "cancelled"
        ? `Hi ${booking.buyer_first_name || "there"},\n\nYour showing at ${address} (${when}) was cancelled. To pick a new time, call or text ${account.phone || account.email}.`
        : `Hi ${booking.buyer_first_name || "there"},\n\nYour showing at ${address} was moved.\n\nNew time: ${when}\n\nQuestions? Call or text ${account.phone || account.email}.`;
  const buyer = await sendMail(booking.buyer_email, buyerSubject, buyerText);

  await builderDb()
    .from("builder_bookings")
    .update({
      notify_realtor_status: realtor.status,
      notify_realtor_detail: realtor.detail,
      notify_buyer_status: buyer.status,
      notify_buyer_detail: buyer.detail,
      updated_at: new Date().toISOString(),
    })
    .eq("id", booking.id);
}

/* ------------------------------------------------------------------ */
/* Booking lifecycle                                                   */
/* ------------------------------------------------------------------ */

function slotAlignmentError(
  calendar: BuilderCalendar,
  startsAt: Date,
): string | null {
  const p = zonedParts(startsAt, calendar.timezone);
  const weekday = WEEKDAY_KEYS[new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay()] ?? "sun";
  const avail = calendar.availability[weekday];
  if (!avail) return "The agent isn't available that day.";
  const start = parseHm(avail.start);
  const end = parseHm(avail.end);
  const mins = p.hour * 60 + p.minute;
  if (mins < start.hour * 60 + start.minute || mins + calendar.slot_minutes > end.hour * 60 + end.minute) {
    return "That time is outside the agent's showing hours.";
  }
  if ((mins - (start.hour * 60 + start.minute)) % calendar.slot_minutes !== 0) {
    return "That time doesn't line up with the agent's showing slots.";
  }
  return null;
}

async function hasConflict(
  calendarId: number,
  startsAt: Date,
  endsAt: Date,
  ignoreBookingId?: number,
): Promise<boolean> {
  let query = builderDb()
    .from("builder_bookings")
    .select("id")
    .eq("calendar_id", calendarId)
    .eq("status", "booked")
    .lt("starts_at", endsAt.toISOString())
    .gt("ends_at", startsAt.toISOString());
  if (ignoreBookingId) query = query.neq("id", ignoreBookingId);
  const { data } = await query.limit(1);
  return (data ?? []).length > 0;
}

export async function createBooking(input: {
  submissionId: number;
  startsAt: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  source?: string;
}): Promise<{ booking: BuilderBooking } | { error: string }> {
  const submission = await getSubmission(input.submissionId);
  if (!submission) return { error: "That tour no longer exists." };
  const db = builderDb();
  const { data: accountRow } = await db
    .from("builder_accounts")
    .select("*")
    .eq("id", submission.account_id)
    .maybeSingle();
  if (!accountRow) return { error: "That tour no longer exists." };
  const account = accountRow as BuilderAccount;
  const calendar = await ensureCalendar(account.id);

  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) return { error: "Pick a valid showing time." };
  if (startsAt.getTime() <= Date.now()) return { error: "That time has already passed." };
  const alignment = slotAlignmentError(calendar, startsAt);
  if (alignment) return { error: alignment };
  const endsAt = new Date(startsAt.getTime() + calendar.slot_minutes * 60 * 1000);
  if (await hasConflict(calendar.id, startsAt, endsAt)) {
    return { error: "That time was just taken — please pick another slot." };
  }

  // The buyer becomes a lead on this listing, same store as every
  // other capture. A lead problem never blocks the booking.
  let leadId: number | null = null;
  try {
    const lead = await captureLead({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
      source: "showing",
      submissionId: submission.id,
    });
    leadId = lead.id;
  } catch {
    leadId = null;
  }

  const { data, error } = await db
    .from("builder_bookings")
    .insert({
      calendar_id: calendar.id,
      submission_id: submission.id,
      account_id: account.id,
      lead_id: leadId,
      buyer_first_name: input.firstName.trim(),
      buyer_last_name: input.lastName.trim(),
      buyer_email: input.email.trim(),
      buyer_phone: input.phone.trim(),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      status: "booked",
      source: input.source === "carol" ? "carol" : "tour_page",
      is_sample: false,
    })
    .select("*")
    .single();
  if (error) {
    // The partial unique index is the backstop for a race.
    if (error.code === "23505") {
      return { error: "That time was just taken — please pick another slot." };
    }
    throw new Error(error.message);
  }
  const booking = data as BuilderBooking;
  await notifyParties(booking, submission, account, calendar, "booked");
  await logActivity(
    account.id,
    "showing_booked",
    `Showing booked — ${listingAddressLine(submission.packet.listing as ListingInput)} at ${startsAt.toISOString()} (${booking.source})`,
  );
  return { booking };
}

export async function listBookingsForAccount(
  accountId: number,
  upcomingOnly = true,
): Promise<(BuilderBooking & { listing: ListingInput | null })[]> {
  let query = builderDb()
    .from("builder_bookings")
    .select("*")
    .eq("account_id", accountId)
    .order("starts_at", { ascending: true })
    .limit(100);
  if (upcomingOnly) query = query.gte("starts_at", new Date().toISOString()).eq("status", "booked");
  const { data } = await query;
  const bookings = (data ?? []) as BuilderBooking[];
  const out: (BuilderBooking & { listing: ListingInput | null })[] = [];
  for (const booking of bookings) {
    const submission = await getSubmission(booking.submission_id);
    out.push({
      ...booking,
      listing: submission ? (submission.packet.listing as ListingInput) : null,
    });
  }
  return out;
}

export async function countUpcomingShowings(accountId: number): Promise<{
  count: number;
  next: BuilderBooking | null;
}> {
  const { data } = await builderDb()
    .from("builder_bookings")
    .select("*")
    .eq("account_id", accountId)
    .eq("status", "booked")
    .gte("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(50);
  const rows = (data ?? []) as BuilderBooking[];
  return { count: rows.length, next: rows[0] ?? null };
}

async function loadOwnedBooking(
  account: BuilderAccount,
  bookingId: number,
): Promise<
  | { booking: BuilderBooking; submission: BuilderSubmission; calendar: BuilderCalendar }
  | { error: string }
> {
  const { data } = await builderDb()
    .from("builder_bookings")
    .select("*")
    .eq("id", bookingId)
    .maybeSingle();
  const booking = data as BuilderBooking | null;
  if (!booking || booking.account_id !== account.id) {
    return { error: "That booking isn't on your calendar." };
  }
  const submission = await getSubmission(booking.submission_id);
  if (!submission) return { error: "That tour no longer exists." };
  const calendar = await ensureCalendar(account.id);
  return { booking, submission, calendar };
}

export async function cancelBooking(
  account: BuilderAccount,
  bookingId: number,
): Promise<{ ok: true } | { error: string }> {
  const loaded = await loadOwnedBooking(account, bookingId);
  if ("error" in loaded) return loaded;
  const { booking, submission, calendar } = loaded;
  if (booking.status === "cancelled") return { error: "That showing is already cancelled." };
  const { error } = await builderDb()
    .from("builder_bookings")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", booking.id);
  if (error) throw new Error(error.message);
  await notifyParties(booking, submission, account, calendar, "cancelled");
  await logActivity(account.id, "showing_cancelled", `Showing #${booking.id} cancelled`);
  return { ok: true };
}

export async function rescheduleBooking(
  account: BuilderAccount,
  bookingId: number,
  newStartsAtIso: string,
): Promise<{ ok: true } | { error: string }> {
  const loaded = await loadOwnedBooking(account, bookingId);
  if ("error" in loaded) return loaded;
  const { booking, submission, calendar } = loaded;
  if (booking.status === "cancelled") return { error: "That showing is cancelled." };
  const startsAt = new Date(newStartsAtIso);
  if (Number.isNaN(startsAt.getTime())) return { error: "Pick a valid showing time." };
  if (startsAt.getTime() <= Date.now()) return { error: "That time has already passed." };
  const alignment = slotAlignmentError(calendar, startsAt);
  if (alignment) return { error: alignment };
  const endsAt = new Date(startsAt.getTime() + calendar.slot_minutes * 60 * 1000);
  if (await hasConflict(calendar.id, startsAt, endsAt, booking.id)) {
    return { error: "That time is already booked — pick another slot." };
  }
  const { error } = await builderDb()
    .from("builder_bookings")
    .update({
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", booking.id);
  if (error) {
    if (error.code === "23505") return { error: "That time is already booked — pick another slot." };
    throw new Error(error.message);
  }
  await notifyParties(
    { ...booking, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() },
    submission,
    account,
    calendar,
    "rescheduled",
  );
  await logActivity(account.id, "showing_rescheduled", `Showing #${booking.id} moved to ${startsAt.toISOString()}`);
  return { ok: true };
}
