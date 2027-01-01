import { NextResponse } from "next/server";

import { createSession, destroySession, isAdmin } from "@/lib/builder/auth";
import { loginAccount, registerAccount } from "@/lib/builder/service";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, string>;
    const action = body.action ?? "";

    if (action === "logout") {
      await destroySession();
      return NextResponse.json({ ok: true });
    }

    if (action === "register") {
      const account = await registerAccount({
        email: body.email ?? "",
        password: body.password ?? "",
        name: body.name ?? "",
        brokerage: body.brokerage ?? "",
        phone: body.phone ?? "",
        personalSubdomain: body.personalSubdomain ?? "",
        kind: body.kind === "brokerage" ? "brokerage" : "agent",
      });
      await createSession(account.id);
      return NextResponse.json({ ok: true, accountId: account.id });
    }

    if (action === "login") {
      const account = await loginAccount(body.email ?? "", body.password ?? "");
      await createSession(account.id);
      // The sign-in door is shared (website /login IS the Tour Builder
      // login); the client lands each role where it belongs — members
      // on their dashboard, admins on the admin view.
      return NextResponse.json({ ok: true, accountId: account.id, isAdmin: isAdmin(account) });
    }

    return NextResponse.json({ ok: false, error: "Unknown action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Something went wrong." },
      { status: 400 },
    );
  }
}
