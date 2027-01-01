import { NextResponse } from "next/server";

import { getCurrentAccount, hashPassword, logActivity } from "@/lib/builder/auth";
import { builderDb } from "@/lib/builder/db";
import { findAccountByEmail } from "@/lib/builder/service";

/** Seats under the signed-in brokerage account. */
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
  return NextResponse.json({ ok: true, seats: data ?? [] });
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
