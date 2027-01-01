import { NextResponse } from "next/server";

import { getCurrentAccount } from "@/lib/builder/auth";
import { cancelBooking, rescheduleBooking } from "@/lib/builder/calendar";

/** The realtor cancels or reschedules one of their own showings.
    Both sides are emailed; outcomes land on the booking. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  const { id } = await params;
  const body = (await request.json()) as { action?: string; startsAt?: string };
  try {
    if (body.action === "cancel") {
      const result = await cancelBooking(account, Number(id));
      if ("error" in result) {
        return NextResponse.json({ ok: false, error: result.error }, { status: 409 });
      }
      return NextResponse.json({ ok: true });
    }
    if (body.action === "reschedule") {
      if (!body.startsAt) {
        return NextResponse.json({ ok: false, error: "Pick the new time." }, { status: 400 });
      }
      const result = await rescheduleBooking(account, Number(id), body.startsAt);
      if ("error" in result) {
        return NextResponse.json({ ok: false, error: result.error }, { status: 409 });
      }
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: "Unknown action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "That didn't work." },
      { status: 500 },
    );
  }
}
