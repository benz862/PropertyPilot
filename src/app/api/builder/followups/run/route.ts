import { NextResponse } from "next/server";

import { getCurrentAccount, isAdmin } from "@/lib/builder/auth";
import { runFollowupJobs } from "@/lib/builder/followups";

/**
 * The scheduled follow-up runner. Vercel Cron calls this every 15
 * minutes (see vercel.json) with the CRON_SECRET as a Bearer token.
 * It can also be triggered by the platform API key, or by Glenn's
 * admin session from the back office ("Run follow-up processing now").
 * One pass: promote not_configured jobs once HeyGen exists, start and
 * poll HeyGen generations, and send due follow-up emails via Resend.
 */
async function authorized(request: Request): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && request.headers.get("authorization") === `Bearer ${cronSecret}`) {
    return true;
  }
  const platformKey = process.env.PLATFORM_API_KEY;
  if (platformKey && request.headers.get("x-platform-api-key") === platformKey) {
    return true;
  }
  const account = await getCurrentAccount();
  return Boolean(account && isAdmin(account));
}

async function handle(request: Request) {
  if (!process.env.CRON_SECRET && !process.env.PLATFORM_API_KEY) {
    return NextResponse.json(
      { ok: false, error: "not_configured", detail: "Set CRON_SECRET so the runner can be called." },
      { status: 503 },
    );
  }
  if (!(await authorized(request))) {
    return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 });
  }
  try {
    const result = await runFollowupJobs();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "The follow-up run failed." },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
