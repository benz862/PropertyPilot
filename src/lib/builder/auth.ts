import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";

import { ADMIN_EMAIL, SESSION_COOKIE, SESSION_DAYS } from "./config";
import { builderDb, type BuilderAccount } from "./db";

/* Password hashing: scrypt with a per-password salt (Node built-in, no new deps). */

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const saltHex = parts[1] ?? "";
  const hashHex = parts[2] ?? "";
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function newToken(): string {
  return `${randomUUID()}.${randomBytes(24).toString("hex")}`;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(accountId: number): Promise<string> {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const { error } = await builderDb().from("builder_sessions").insert({
    token_hash: hashToken(token),
    account_id: accountId,
    expires_at: expires.toISOString(),
  });
  if (error) throw new Error(error.message);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    expires,
  });
  return token;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await builderDb().from("builder_sessions").delete().eq("token_hash", hashToken(token));
  }
  cookieStore.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

/** The signed-in builder account, or null. Never throws on a missing DB. */
export async function getCurrentAccount(): Promise<BuilderAccount | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const db = builderDb();
    const { data: session } = await db
      .from("builder_sessions")
      .select("account_id, expires_at")
      .eq("token_hash", hashToken(token))
      .maybeSingle();
    if (!session) return null;
    if (new Date(session.expires_at as string).getTime() < Date.now()) return null;
    const { data: account } = await db
      .from("builder_accounts")
      .select("*")
      .eq("id", session.account_id as number)
      .maybeSingle();
    return (account as BuilderAccount | null) ?? null;
  } catch {
    return null;
  }
}

export function isAdmin(account: BuilderAccount): boolean {
  return account.is_admin || account.email.toLowerCase() === ADMIN_EMAIL;
}

export async function logActivity(
  accountId: number,
  kind: string,
  detail: string,
): Promise<void> {
  try {
    await builderDb().from("builder_activity").insert({
      account_id: accountId,
      kind,
      detail,
    });
  } catch {
    // Activity logging must never break the action it records.
  }
}
