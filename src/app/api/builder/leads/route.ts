import { NextResponse } from "next/server";

import { getCurrentAccount } from "@/lib/builder/auth";
import { captureLead, listLeadsForAccount } from "@/lib/builder/service";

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
    });
    return NextResponse.json({ ok: true, leadId: lead.id, ghlStatus: lead.ghl_status });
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
