import { NextResponse } from "next/server";

import { hashPassword, newToken } from "@/lib/builder/auth";
import { packByTier, propertyCodeFromAddress } from "@/lib/builder/config";
import { builderDb } from "@/lib/builder/db";

/**
 * One-time data migration from the Muse Space "propertypilot-tour-builder".
 *
 * Guarded by the BUILDER_SEED_SECRET env var (sent as the x-seed-secret
 * header). Passwords arrive in the request body only — they are never stored
 * in code. Idempotent: accounts are matched by email, the migrated order by
 * account + tier, and the migrated submission by account + address.
 * The migrated submission is recorded with its original GHL status; the seed
 * deliberately does NOT re-POST anything to GoHighLevel.
 */
interface SeedAccount {
  email: string;
  password: string;
  name: string;
  brokerage: string;
  phone: string;
  subdomain: string;
  kind: "agent" | "brokerage";
  isAdmin?: boolean;
  packTier?: string | null;
  packPaid?: boolean;
  /** Create the order as pending_payment without activating the pack. */
  packPendingOrder?: boolean;
  /** Seats: the brokerage owner's email. The seat shares the owner's
      subdomain and pack; list the owner earlier in the accounts array. */
  parentEmail?: string;
  /** Seats: slots allocated to this seat from the owner's pack. */
  allocatedSlots?: number;
}

interface SeedBody {
  accounts: SeedAccount[];
  submission?: {
    accountEmail: string;
    packet: Record<string, unknown>;
    revision: number;
    ghlStatus: string;
    ghlDetail: string;
    emailStatus: string;
    status: string;
    listingStatus: string;
    followupSetting?: { enabled: boolean; sendTiming: string } | null;
  } | null;
}

export async function POST(request: Request) {
  const secret = process.env.BUILDER_SEED_SECRET;
  if (!secret) {
    return NextResponse.json({ ok: false, error: "Seed is not configured." }, { status: 404 });
  }
  if (request.headers.get("x-seed-secret") !== secret) {
    return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 });
  }
  try {
    const body = (await request.json()) as SeedBody;
    const db = builderDb();
    const created: Record<string, number> = {};
    const createdSubdomain: Record<string, string> = {};

    for (const seed of body.accounts ?? []) {
      const email = seed.email.toLowerCase();
      const { data: existing } = await db
        .from("builder_accounts")
        .select("id")
        .eq("email", email)
        .maybeSingle();
      let accountId = (existing as { id: number } | null)?.id ?? null;
      const parentId = seed.parentEmail ? created[seed.parentEmail.toLowerCase()] : undefined;
      if (seed.parentEmail && !parentId) {
        throw new Error(`Seed seat ${email}: parent ${seed.parentEmail} was not seeded first.`);
      }
      // Seats share the owner's subdomain and draw on the owner's pack;
      // they never carry a pack of their own.
      const subdomain = parentId
        ? (createdSubdomain[seed.parentEmail!.toLowerCase()] ?? seed.subdomain)
        : seed.subdomain;
      const pack = parentId ? null : packByTier(seed.packTier);
      if (!accountId) {
        const { data, error } = await db
          .from("builder_accounts")
          .insert({
            email,
            password_hash: hashPassword(seed.password),
            name: seed.name,
            brokerage: seed.brokerage,
            phone: seed.phone,
            personal_subdomain: subdomain,
            kind: seed.kind,
            parent_id: parentId ?? null,
            allocated_slots: seed.allocatedSlots ?? null,
            is_admin: Boolean(seed.isAdmin),
            pack_tier: pack && seed.packPaid ? pack.tier : null,
            pack_slots: pack && seed.packPaid ? pack.slots : 0,
            pack_price_dollars: pack && seed.packPaid ? pack.priceDollars : 0,
            pack_active: Boolean(pack && seed.packPaid),
          })
          .select("id")
          .single();
        if (error) throw new Error(`Seed account ${email}: ${error.message}`);
        accountId = (data as { id: number }).id;
      } else if (seed.allocatedSlots !== undefined || parentId) {
        // Re-seed: keep an existing seat's parent and allocation exact.
        const { error } = await db
          .from("builder_accounts")
          .update({
            parent_id: parentId ?? null,
            allocated_slots: seed.allocatedSlots ?? null,
          })
          .eq("id", accountId);
        if (error) throw new Error(`Seed seat ${email}: ${error.message}`);
      }
      created[email] = accountId;
      createdSubdomain[email] = subdomain;

      if (pack && (seed.packPaid || seed.packPendingOrder)) {
        const { data: existingOrder } = await db
          .from("builder_orders")
          .select("id")
          .eq("account_id", accountId)
          .eq("tier", pack.tier)
          .maybeSingle();
        if (!existingOrder) {
          const { error } = await db.from("builder_orders").insert({
            account_id: accountId,
            tier: pack.tier,
            label: pack.label,
            price_dollars: pack.priceDollars,
            billing: pack.billing,
            stripe_price_id: pack.stripePriceId,
            status: seed.packPaid ? "paid" : "pending_payment",
            access_token: newToken(),
            checkout_state: "migrated",
            paid_at: seed.packPaid ? new Date().toISOString() : null,
          });
          if (error) throw new Error(`Seed order ${email}: ${error.message}`);
        }
      }
    }

    let submissionId: number | null = null;
    if (body.submission) {
      const accountId = created[body.submission.accountEmail.toLowerCase()];
      if (!accountId) throw new Error("Seed submission's account was not seeded.");
      const listing = body.submission.packet.listing as { address?: string };
      const { data: existingSub } = await db
        .from("builder_submissions")
        .select("id, packet")
        .eq("account_id", accountId);
      const already = ((existingSub ?? []) as { id: number; packet: Record<string, unknown> }[]).find(
        (s) => (s.packet.listing as { address?: string })?.address === listing.address,
      );
      if (already) {
        submissionId = already.id;
      } else {
        const { data, error } = await db
          .from("builder_submissions")
          .insert({
            account_id: accountId,
            manage_token: newToken(),
            property_code:
              (body.submission.packet.propertyCode as string | undefined) ??
              propertyCodeFromAddress(listing.address ?? ""),
            status: body.submission.status,
            listing_status: body.submission.listingStatus,
            packet: body.submission.packet,
            revision: body.submission.revision,
            ghl_status: body.submission.ghlStatus,
            ghl_detail: body.submission.ghlDetail,
            email_status: body.submission.emailStatus,
          })
          .select("id")
          .single();
        if (error) throw new Error(`Seed submission: ${error.message}`);
        submissionId = (data as { id: number }).id;
      }
    }

    // Every seeded account gets its default showing calendar
    // (Mon–Sat 9–6, 30-minute slots, from the table defaults).
    // No sample bookings are seeded.
    for (const accountId of Object.values(created)) {
      await db
        .from("builder_calendars")
        .upsert(
          { account_id: accountId },
          { onConflict: "account_id", ignoreDuplicates: true },
        );
    }

    if (body.submission?.followupSetting && submissionId) {
      const { error } = await db
        .from("builder_followup_settings")
        .upsert(
          {
            submission_id: submissionId,
            enabled: body.submission.followupSetting.enabled,
            send_timing: body.submission.followupSetting.sendTiming,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "submission_id" },
        );
      if (error) throw new Error(`Seed follow-up setting: ${error.message}`);
    }

    return NextResponse.json({ ok: true, accounts: created, submissionId });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Seed failed." },
      { status: 400 },
    );
  }
}
