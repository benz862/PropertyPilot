import { redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BuyPackButtons, VerifyPaymentButton } from "@/components/builder/orders-client";
import { getCurrentAccount } from "@/lib/builder/auth";
import { listMyOrders, packOwner } from "@/lib/builder/service";

export const dynamic = "force-dynamic";

export default async function BuilderOrdersPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  const owner = await packOwner(account);
  const orders = await listMyOrders(account);

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold">Packs & orders</h1>
        <p className="text-sm text-muted-foreground">
          {owner.pack_active
            ? `Your ${owner.pack_tier} pack is active — ${owner.pack_slots} slots.`
            : "No active pack yet. Choose one and your tour slots open up."}
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>Your orders</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {orders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders yet.</p>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="space-y-2 rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    #{o.id} · {o.label} · ${o.price_dollars.toLocaleString()}
                    {o.billing === "monthly" ? "/mo" : " one-time"}
                  </p>
                  <Badge variant={o.status === "paid" ? "default" : "secondary"}>
                    {o.status === "paid" ? "Paid" : o.status === "cancelled" ? "Cancelled" : "Pending payment"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Ordered{" "}
                  {new Date(o.created_at).toLocaleDateString("en-US", {
                    month: "short", day: "numeric", year: "numeric",
                  })}
                  {o.paid_at
                    ? ` · paid ${new Date(o.paid_at).toLocaleDateString("en-US", {
                        month: "short", day: "numeric", year: "numeric",
                      })}`
                    : ""}
                </p>
                {o.status === "pending_payment" ? (
                  <div className="space-y-2">
                    {o.checkout_url ? (
                      <Button asChild className="h-11">
                        <a href={o.checkout_url}>Pay with Stripe</a>
                      </Button>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {o.checkout_state === "not_configured"
                          ? "Online checkout isn't switched on for this order yet — PropertyPilot will confirm your payment manually and activate your pack."
                          : "Your checkout link is being prepared."}
                      </p>
                    )}
                    <VerifyPaymentButton orderId={o.id} accessToken={o.access_token} />
                  </div>
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{owner.pack_active ? "Add capacity — switch or add a pack" : "Choose your pack"}</CardTitle></CardHeader>
        <CardContent>
          <BuyPackButtons hasActivePack={owner.pack_active} />
          <p className="mt-3 text-sm text-muted-foreground">
            Unused listings are not refunded or carried over.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
