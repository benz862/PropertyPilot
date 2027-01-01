import { NextResponse } from "next/server";

import { getCurrentAccount } from "@/lib/builder/auth";
import {
  FOLLOWUP_TIMINGS,
  getFollowupSetting,
  updateFollowupSetting,
} from "@/lib/builder/followups";
import type { FollowupTiming } from "@/lib/builder/db";
import {
  accountOwnsSubmission,
  getSubmission,
} from "@/lib/builder/service";

/** The listing's follow-up on/off + send-timing controls. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  const { id } = await params;
  const submission = await getSubmission(Number(id));
  if (!submission) {
    return NextResponse.json({ ok: false, error: "That tour no longer exists." }, { status: 404 });
  }
  if (!(await accountOwnsSubmission(account, submission))) {
    return NextResponse.json(
      { ok: false, error: "That tour isn't on your account." },
      { status: 403 },
    );
  }
  const body = (await request.json()) as {
    enabled?: boolean;
    sendTiming?: string;
  };
  if (
    body.sendTiming !== undefined &&
    !FOLLOWUP_TIMINGS.includes(body.sendTiming as FollowupTiming)
  ) {
    return NextResponse.json({ ok: false, error: "Unknown send timing." }, { status: 400 });
  }
  const setting = await updateFollowupSetting(submission.id, {
    enabled: typeof body.enabled === "boolean" ? body.enabled : undefined,
    sendTiming: body.sendTiming as FollowupTiming | undefined,
  });
  return NextResponse.json({ ok: true, setting, current: await getFollowupSetting(submission.id) });
}
