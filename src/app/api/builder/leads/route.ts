import { NextResponse } from "next/server";

import { getCurrentAccount } from "@/lib/builder/auth";
import { builderDb, type BuilderAccount } from "@/lib/builder/db";
import { createFollowupJobForLead } from "@/lib/builder/followups";
import {
  captureLead,
  getSubmission,
  listLeadsForAccount,
} from "@/lib/builder/service";

/**
 * Public buyer-lead capture (tour CTA / guestbook). The lead is saved first;
 * a failed GoHighLevel POST never loses it — its sync status says so.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      source?: string;
      submissionId?: number | null;
      subdomain?: string | null;
      propertyVisited?: string | null;
      property_visited?: string | null;
    };
    if (!body.firstName && !body.email && !body.phone) {
      return NextResponse.json(
        { ok: false, error: "Tell us at least your name and a way to reach you." },
        { status: 400 },
      );
    }
    const lead = await captureLead({
      firstName: body.firstName ?? "",
      lastName: body.lastName ?? "",
      email: body.email ?? "",
      phone: body.phone ?? "",
      source: body.source ?? "cta",
      submissionId: body.submissionId ?? null,
      subdomain: body.subdomain ?? null,
      propertyVisited: body.propertyVisited ?? body.property_visited ?? null,
    });
    // A guestbook sign-in for a listing also creates its personalised
    // follow-up video job (when the listing has follow-ups on). A job
    // problem never loses the lead — the lead is already saved.
    let followup: { jobId: number; status: string } | null = null;
    if (lead.source === "guestbook" && lead.submission_id) {
      try {
        const submission = await getSubmission(lead.submission_id);
        if (submission) {
          const { data: accountRow } = await builderDb()
            .from("builder_accounts")
            .select("*")
            .eq("id", submission.account_id)
            .maybeSingle();
          if (accountRow) {
            const job = await createFollowupJobForLead({
              lead,
              submission,
              account: accountRow as BuilderAccount,
            });
            if (job) followup = { jobId: job.id, status: job.status };
          }
        }
      } catch {
        followup = null;
      }
    }
    return NextResponse.json({ ok: true, leadId: lead.id, ghlStatus: lead.ghl_status, followup });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "That didn't go through." },
      { status: 400 },
    );
  }
}

/** The signed-in member's own leads. */
export async function GET() {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  const leads = await listLeadsForAccount(account);
  return NextResponse.json({ ok: true, leads });
}
