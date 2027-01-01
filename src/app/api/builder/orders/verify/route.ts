import { NextResponse } from "next/server";

import { getCurrentAccount } from "@/lib/builder/auth";
import { verifyOrderPayment } from "@/lib/builder/service";

/**
 * Payment verification keyed by the order's unguessable access token.
 * This is the payment-verification step — there is deliberately no Stripe
 * webhook. It checks the order's Checkout session with Stripe directly.
 */
export async function POST(request: Request) {
  const account = await getCurrentAccount();
  if (!account) {
    return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  }
  try {
    const body = (await request.json()) as { orderId?: number; accessToken?: string };
    if (!body.orderId || !body.accessToken) {
      return NextResponse.json(
        { ok: false, error: "Missing order or access token." },
        { status: 400 },
      );
    }
    const result = await verifyOrderPayment(body.orderId, body.accessToken);
    return NextResponse.json({
      ok: true,
      verified: result.verified,
      detail: result.detail,
      status: result.order.status,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Verification failed." },
      { status: 400 },
    );
  }
}
