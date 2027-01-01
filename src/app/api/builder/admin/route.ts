import { NextResponse } from "next/server";

import { getCurrentAccount, isAdmin, logActivity } from "@/lib/builder/auth";
import { builderDb, type BuilderAccount, type BuilderOrder, type BuilderSubmission } from "@/lib/builder/db";
import { listAllFollowupJobs } from "@/lib/builder/followups";
import { postOrderToGhl } from "@/lib/builder/ghl";
import { activateOrder, buildOrderPayload, slotUsage } from "@/lib/builder/service";

async function requireAdmin() {
  const account = await getCurrentAccount();
  if (!account) return { error: NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 }) };
  if (!isAdmin(account)) {
    return { error: NextResponse.json({ ok: false, error: "Admin access only." }, { status: 403 }) };
  }
  return { account };
}

/** The whole back office: accounts, orders, submissions, leads, activity. */
export async function GET() {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;
  const db = builderDb();
  const [accountsRes, ordersRes, submissionsRes, leadsRes, activityRes] = await Promise.all([
    db.from("builder_accounts").select("*").order("created_at", { ascending: true }),
    db.from("builder_orders").select("*").order("created_at", { ascending: false }),
    db.from("builder_submissions").select("*").order("created_at", { ascending: false }),
    db.from("builder_leads").select("*").order("created_at", { ascending: false }),
    db.from("builder_activity").select("*").order("created_at", { ascending: false }).limit(100),
  ]);
  const accounts = (accountsRes.data ?? []) as BuilderAccount[];
  const withUsage = await Promise.all(
    accounts.map(async (a) => ({ account: a, usage: await slotUsage(a) })),
  );
  return NextResponse.json({
    ok: true,
    accounts: withUsage.map(({ account: a, usage }) => ({
      id: a.id,
      email: a.email,
      name: a.name,
      brokerage: a.brokerage,
      phone: a.phone,
      subdomain: a.personal_subdomain,
      kind: a.kind,
      parentId: a.parent_id,
      isAdmin: a.is_admin,
      packTier: a.pack_tier,
      packActive: a.pack_active,
      packSlots: a.pack_slots,
      slotsUsed: usage.used,
      slotsSold: usage.sold,
      lastSignInAt: a.last_sign_in_at,
      signInCount: a.sign_in_count,
      createdAt: a.created_at,
    })),
    orders: (ordersRes.data ?? []) as BuilderOrder[],
    submissions: (submissionsRes.data ?? []) as BuilderSubmission[],
    leads: leadsRes.data ?? [],
    activity: activityRes.data ?? [],
    followupJobs: await listAllFollowupJobs(100).catch(() => []),
  });
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.error) return gate.error;
  const admin = gate.account as BuilderAccount;
  try {
    const body = (await request.json()) as {
      action?: string;
      orderId?: number;
      submissionId?: number;
      status?: string;
    };
    const db = builderDb();

    if (body.action === "mark_order_paid") {
      const { data } = await db
        .from("builder_orders")
        .select("*")
        .eq("id", body.orderId ?? 0)
        .maybeSingle();
      const order = data as BuilderOrder | null;
      if (!order) throw new Error("That order doesn't exist.");
      if (order.status === "paid") return NextResponse.json({ ok: true, detail: "Already paid." });
      const activated = await activateOrder(order);
      await logActivity(admin.id, "admin_mark_paid", `Order #${order.id} marked paid (${order.label})`);
      return NextResponse.json({ ok: true, order: activated });
    }

    if (body.action === "set_submission_status") {
      const status = body.status ?? "";
      if (!["submitted", "in_production", "delivered"].includes(status)) {
        throw new Error("Unknown status.");
      }
      const { error } = await db
        .from("builder_submissions")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", body.submissionId ?? 0);
      if (error) throw new Error(error.message);
      await logActivity(admin.id, "admin_status", `Submission #${body.submissionId} → ${status}`);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "resync_ghl") {
      const { data } = await db
        .from("builder_submissions")
        .select("*")
        .eq("id", body.submissionId ?? 0)
        .maybeSingle();
      const submission = data as BuilderSubmission | null;
      if (!submission) throw new Error("That submission doesn't exist.");
      const { data: ownerRow } = await db
        .from("builder_accounts")
        .select("*")
        .eq("id", submission.account_id)
        .maybeSingle();
      const payload = buildOrderPayload({
        submissionId: submission.id,
        account: ownerRow as BuilderAccount,
        packet: submission.packet,
        revision: submission.revision,
      });
      const result = await postOrderToGhl(payload);
      await db
        .from("builder_submissions")
        .update({ ghl_status: result.status, ghl_detail: result.detail })
        .eq("id", submission.id);
      return NextResponse.json({ ok: true, ghlStatus: result.status, ghlDetail: result.detail });
    }

    if (body.action === "delete_submission") {
      const { error } = await db
        .from("builder_submissions")
        .delete()
        .eq("id", body.submissionId ?? 0);
      if (error) throw new Error(error.message);
      await logActivity(admin.id, "admin_delete", `Submission #${body.submissionId} deleted`);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "Unknown action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "That didn't work." },
      { status: 400 },
    );
  }
}
