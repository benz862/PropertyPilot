import { NextResponse } from "next/server";

import { getCurrentAccount, hashPassword, logActivity } from "@/lib/builder/auth";
import { builderDb } from "@/lib/builder/db";
import {
  brokerageSlotSplit,
  findAccountByEmail,
  setSeatAllocation,
} from "@/lib/builder/service";

/** Seats under the signed-in brokerage account, with the slot split:
    each seat's allocation and live usage, plus the pack picture. */
export async function GET() {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  const { data } = await builderDb()
    .from("builder_accounts")
    .select("id, email, name, brokerage, phone, personal_subdomain, kind, created_at, last_sign_in_at, sign_in_count")
    .eq("parent_id", account.id)
    .order("created_at", { ascending: true });
  const seats = data ?? [];
  let split: Awaited<ReturnType<typeof brokerageSlotSplit>> | null = null;
  try {
    split = await brokerageSlotSplit(account);
  } catch {
    split = null;
  }
  const enriched = seats.map((seat) => {
    const row = split?.rows.find((r) => r.seatId === (seat as { id: number }).id);
    return {
      ...seat,
      allocated_slots: row?.allocated ?? 0,
      used_slots: row?.used ?? 0,
    };
  });
  return NextResponse.json({
    ok: true,
    seats: enriched,
    pack: {
      slots: account.pack_slots,
      active: account.pack_active,
      tier: account.pack_tier,
      allocatedTotal: split?.allocatedTotal ?? 0,
      unallocated: split?.unallocated ?? account.pack_slots,
    },
  });
}

/**
 * Set one seat's slot allocation (brokerage owner only). The rules —
 * whole slots, never below the seat's live tours, the split never
 * summing past the pack — are enforced in the service, not here.
 */
export async function PUT(request: Request) {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  if (account.kind !== "brokerage") {
    return NextResponse.json(
      { ok: false, error: "Seats belong to brokerage accounts." },
      { status: 403 },
    );
  }
  try {
    const body = (await request.json()) as { seatId?: number; allocatedSlots?: number };
    const seatId = Number(body.seatId);
    const next = Number(body.allocatedSlots);
    if (!Number.isInteger(seatId) || seatId <= 0) {
      throw new Error("Which seat is this allocation for?");
    }
    const rows = await setSeatAllocation(account, seatId, next);
    const split = await brokerageSlotSplit(account);
    return NextResponse.json({ ok: true, seats: rows, ...split });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "That allocation wasn't saved." },
      { status: 400 },
    );
  }
}

/**
 * Add an agent seat under the signed-in brokerage account: its own sign-in,
 * grouped under the brokerage, sharing its branding, subdomain and pack.
 */
export async function POST(request: Request) {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  if (account.kind !== "brokerage") {
    return NextResponse.json(
      { ok: false, error: "Seats belong to brokerage accounts." },
      { status: 403 },
    );
  }
  try {
    const body = (await request.json()) as {
      email?: string; password?: string; name?: string; phone?: string;
    };
    const email = (body.email ?? "").trim().toLowerCase();
    if (!email || !body.password || body.password.length < 8) {
      throw new Error("Each seat needs an email and a password of at least 8 characters.");
    }
    if (await findAccountByEmail(email)) {
      throw new Error("An account with that email already exists.");
    }
    const { data, error } = await builderDb()
      .from("builder_accounts")
      .insert({
        email,
        password_hash: hashPassword(body.password),
        name: (body.name ?? "").trim(),
        brokerage: account.brokerage,
        phone: (body.phone ?? "").trim(),
        personal_subdomain: account.personal_subdomain,
        kind: "agent",
        parent_id: account.id,
      })
      .select("id, email, name")
      .single();
    if (error) throw new Error(error.message);
    await logActivity(account.id, "seat_created", `Seat added: ${email}`);
    return NextResponse.json({ ok: true, seat: data });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "That seat wasn't added." },
      { status: 400 },
    );
  }
}
