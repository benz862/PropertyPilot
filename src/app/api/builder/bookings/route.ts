import { NextResponse } from "next/server";

import { createBooking } from "@/lib/builder/calendar";

/**
 * Book a private showing on the listing realtor's own calendar.
 * Used by the tour booking page; the same endpoint is the data path a
 * phone booking (Carol) uses later, with source "carol". The buyer
 * becomes a lead on the listing, and both sides are emailed — the
 * outcomes are recorded on the booking.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as {
    submissionId?: number;
    startsAt?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    source?: string;
  };
  if (!body.submissionId || !body.startsAt) {
    return NextResponse.json(
      { ok: false, error: "Pick a showing time first." },
      { status: 400 },
    );
  }
  if (!body.firstName?.trim() || !body.email?.trim()) {
    return NextResponse.json(
      { ok: false, error: "Your name and email are needed to book." },
      { status: 400 },
    );
  }
  try {
    const result = await createBooking({
      submissionId: body.submissionId,
      startsAt: body.startsAt,
      firstName: body.firstName,
      lastName: body.lastName ?? "",
      email: body.email,
      phone: body.phone ?? "",
      source: body.source,
    });
    if ("error" in result) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 409 });
    }
    return NextResponse.json({
      ok: true,
      bookingId: result.booking.id,
      startsAt: result.booking.starts_at,
      notifyRealtor: result.booking.notify_realtor_status,
      notifyBuyer: result.booking.notify_buyer_status,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "The booking failed." },
      { status: 500 },
    );
  }
}
