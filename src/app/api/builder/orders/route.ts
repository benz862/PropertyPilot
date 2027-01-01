import { NextResponse } from "next/server";

import { getCurrentAccount } from "@/lib/builder/auth";
import { createOrder } from "@/lib/builder/service";

export async function POST(request: Request) {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  try {
    const body = (await request.json()) as { tier?: string };
    const order = await createOrder(account, body.tier ?? "");
    return NextResponse.json({
      ok: true,
      order: {
        id: order.id,
        label: order.label,
        priceDollars: order.price_dollars,
        status: order.status,
        checkoutUrl: order.checkout_url,
        checkoutState: order.checkout_state,
        accessToken: order.access_token,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not create that order." },
      { status: 400 },
    );
  }
}
