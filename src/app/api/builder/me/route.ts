import { NextResponse } from "next/server";

import { getCurrentAccount, isAdmin } from "@/lib/builder/auth";
import { guestbookUrl, tourPageUrl } from "@/lib/builder/config";
import type { BuilderSubmission } from "@/lib/builder/db";
import {
  type ListingInput,
  changePassword,
  listLeadsForAccount,
  listMyOrders,
  listMySubmissions,
  packOwner,
  slotUsage,
  updateProfile,
} from "@/lib/builder/service";

function tourCard(submission: BuilderSubmission, subdomain: string) {
  const packet = submission.packet;
  const listing = packet.listing as ListingInput;
  const media = (packet.media ?? {}) as { welcomePhotoUrl?: string };
  return {
    id: submission.id,
    status: submission.status,
    listingStatus: submission.listing_status,
    revision: submission.revision,
    createdAt: submission.created_at,
    address: listing.address,
    city: listing.city,
    state: listing.state,
    zip: listing.zip,
    price: listing.price,
    headline: listing.headline,
    coverPhotoUrl: media.welcomePhotoUrl ?? null,
    tourUrl: tourPageUrl(subdomain, listing.address),
    guestbookUrl: guestbookUrl(listing),
    ghlStatus: submission.ghl_status,
  };
}

export async function GET() {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  try {
    const owner = await packOwner(account);
    const [usage, submissions, orders, leads] = await Promise.all([
      slotUsage(owner),
      listMySubmissions(account),
      listMyOrders(account),
      listLeadsForAccount(account),
    ]);
    const leadCountBySubmission = new Map<number, number>();
    for (const lead of leads) {
      if (lead.submission_id) {
        leadCountBySubmission.set(
          lead.submission_id,
          (leadCountBySubmission.get(lead.submission_id) ?? 0) + 1,
        );
      }
    }
    return NextResponse.json({
      ok: true,
      account: {
        id: account.id,
        email: account.email,
        name: account.name,
        brokerage: account.brokerage,
        phone: account.phone,
        subdomain: account.personal_subdomain,
        kind: account.kind,
        isAdmin: isAdmin(account),
        packTier: owner.pack_tier,
        packActive: owner.pack_active,
      },
      pack: {
        tier: owner.pack_tier,
        slots: owner.pack_slots,
        priceDollars: owner.pack_price_dollars,
        active: owner.pack_active,
        used: usage.used,
        sold: usage.sold,
        remaining: usage.remaining,
      },
      tours: submissions.map((s) => ({
        ...tourCard(s, account.personal_subdomain),
        leadCount: leadCountBySubmission.get(s.id) ?? 0,
      })),
      orders: orders.map((o) => ({
        id: o.id,
        label: o.label,
        tier: o.tier,
        priceDollars: o.price_dollars,
        billing: o.billing,
        status: o.status,
        checkoutUrl: o.checkout_url,
        checkoutState: o.checkout_state,
        accessToken: o.access_token,
        createdAt: o.created_at,
        paidAt: o.paid_at,
      })),
      leads: leads.map((l) => ({
        id: l.id,
        name: `${l.first_name} ${l.last_name}`.trim(),
        email: l.email,
        phone: l.phone,
        listingTag: l.listing_tag,
        source: l.source,
        submissionId: l.submission_id,
        createdAt: l.created_at,
      })),
      newLeads: leads.length,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not load your dashboard." },
      { status: 500 },
    );
  }
}

/**
 * Account self-service from Settings: action "profile" updates name,
 * company, phone and tour address; action "password" changes the
 * password (current password required). Both need a live session.
 */
export async function POST(request: Request) {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  try {
    const body = (await request.json()) as Record<string, string>;
    if (body.action === "profile") {
      const updated = await updateProfile(account, {
        name: body.name ?? "",
        brokerage: body.brokerage ?? "",
        phone: body.phone ?? "",
        personalSubdomain: body.personalSubdomain ?? "",
      });
      return NextResponse.json({
        ok: true,
        account: {
          name: updated.name,
          brokerage: updated.brokerage,
          phone: updated.phone,
          subdomain: updated.personal_subdomain,
        },
      });
    }
    if (body.action === "password") {
      if ((body.newPassword ?? "") !== (body.confirmPassword ?? "")) {
        throw new Error("The new password and its confirmation don't match.");
      }
      await changePassword(account, body.currentPassword ?? "", body.newPassword ?? "");
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: "Unknown action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Something went wrong." },
      { status: 400 },
    );
  }
}
