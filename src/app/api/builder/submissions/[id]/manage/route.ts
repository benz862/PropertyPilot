import { NextResponse } from "next/server";

import { getCurrentAccount, logActivity } from "@/lib/builder/auth";
import { builderDb, type BuilderAccount } from "@/lib/builder/db";
import {
  accountOwnsSubmission,
  getSubmission,
  packOwner,
  slotUsage,
  type ListingInput,
} from "@/lib/builder/service";

/**
 * Mark a listing sold (frees its slot, tour stays as a showcase for
 * 90 days, then stops — see isSoldExpired), return it to active
 * (re-uses a slot, clears the sold clock), or delete it. Authorized
 * either by the signed-in owning member or by the submission's
 * unguessable management code.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const submission = await getSubmission(Number(id));
    if (!submission) {
      return NextResponse.json({ ok: false, error: "That tour no longer exists." }, { status: 404 });
    }
    const body = (await request.json()) as { op?: string; manageToken?: string };
    const op = body.op ?? "";

    let authorized = false;
    let actorId = submission.account_id;
    if (body.manageToken && body.manageToken === submission.manage_token) {
      authorized = true;
    } else {
      const account = await getCurrentAccount();
      if (account && (await accountOwnsSubmission(account, submission))) {
        authorized = true;
        actorId = account.id;
      }
    }
    if (!authorized) {
      return NextResponse.json(
        { ok: false, error: "That tour isn't on your account, so it can't be managed from here." },
        { status: 403 },
      );
    }

    const db = builderDb();
    const listing = submission.packet.listing as ListingInput;
    if (op === "delete") {
      await db.from("builder_submissions").delete().eq("id", submission.id);
      await logActivity(actorId, "tour_deleted", `${listing.address} — submission #${submission.id} deleted`);
      return NextResponse.json({ ok: true, deleted: true });
    }
    if (op === "sold") {
      const now = new Date().toISOString();
      await db
        .from("builder_submissions")
        .update({ listing_status: "sold", sold_at: now, updated_at: now })
        .eq("id", submission.id);
      await logActivity(actorId, "tour_sold", `${listing.address} — submission #${submission.id} marked Sold`);
      return NextResponse.json({ ok: true, listingStatus: "sold" });
    }
    if (op === "active") {
      if (submission.listing_status !== "active") {
        const { data: ownerRow } = await db
          .from("builder_accounts")
          .select("*")
          .eq("id", submission.account_id)
          .maybeSingle();
        if (ownerRow) {
          const owner = await packOwner(ownerRow as BuilderAccount);
          const usage = await slotUsage(owner);
          if (usage.remaining <= 0) {
            return NextResponse.json(
              { ok: false, error: "No free slot — this tour can't go back to active until another tour is marked sold or deleted." },
              { status: 400 },
            );
          }
        }
      }
      await db
        .from("builder_submissions")
        .update({ listing_status: "active", sold_at: null, updated_at: new Date().toISOString() })
        .eq("id", submission.id);
      await logActivity(actorId, "tour_active", `${listing.address} — submission #${submission.id} back to Active`);
      return NextResponse.json({ ok: true, listingStatus: "active" });
    }
    return NextResponse.json({ ok: false, error: "Unknown operation." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "That didn't work." },
      { status: 400 },
    );
  }
}
