import { NextResponse } from "next/server";

import { ensureCalendar, listOpenDays } from "@/lib/builder/calendar";
import { getSubmission } from "@/lib/builder/service";

/**
 * Open showing slots for one listing, on that listing realtor's own
 * calendar. Public (a buyer picking a time needs no account); it
 * exposes availability only, never buyer details.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const submissionId = Number(url.searchParams.get("submissionId"));
  if (!submissionId) {
    return NextResponse.json({ ok: false, error: "submissionId is required." }, { status: 400 });
  }
  const submission = await getSubmission(submissionId);
  if (!submission) {
    return NextResponse.json({ ok: false, error: "That tour no longer exists." }, { status: 404 });
  }
  const calendar = await ensureCalendar(submission.account_id);
  const days = await listOpenDays(calendar, 14);
  return NextResponse.json({
    ok: true,
    timezone: calendar.timezone,
    slotMinutes: calendar.slot_minutes,
    days,
  });
}
