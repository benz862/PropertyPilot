import { NextResponse } from "next/server";

import { getCurrentAccount } from "@/lib/builder/auth";
import {
  ensureCalendar,
  updateCalendarSettings,
} from "@/lib/builder/calendar";
import type { CalendarAvailability } from "@/lib/builder/db";

/** The signed-in realtor's own calendar settings. */
export async function GET() {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  const calendar = await ensureCalendar(account.id);
  return NextResponse.json({ ok: true, calendar });
}

export async function POST(request: Request) {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  const body = (await request.json()) as {
    availability?: CalendarAvailability;
    slotMinutes?: number;
    timezone?: string;
    notifyEnabled?: boolean;
  };
  if (
    body.slotMinutes !== undefined &&
    ![15, 20, 30, 45, 60].includes(body.slotMinutes)
  ) {
    return NextResponse.json({ ok: false, error: "Slot length must be 15, 20, 30, 45 or 60 minutes." }, { status: 400 });
  }
  if (body.timezone !== undefined) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: body.timezone });
    } catch {
      return NextResponse.json({ ok: false, error: "Unknown timezone." }, { status: 400 });
    }
  }
  const calendar = await updateCalendarSettings(account.id, {
    availability: body.availability,
    slotMinutes: body.slotMinutes,
    timezone: body.timezone,
    notifyEnabled: body.notifyEnabled,
  });
  return NextResponse.json({ ok: true, calendar });
}
