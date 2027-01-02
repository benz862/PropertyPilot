"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { PACKS } from "@/lib/builder/config";

export function BuyPackButtons({ hasActivePack }: { hasActivePack: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function buy(tier: string) {
    setBusy(tier);
    setError("");
    const res = await fetch("/api/builder/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tier }),
    });
    const json = (await res.json()) as {
      ok: boolean; error?: string;
      order?: { checkoutUrl: string | null };
    };
    setBusy("");
    if (!json.ok) {
      setError(json.error ?? "That order didn't start.");
      return;
    }
    if (json.order?.checkoutUrl) {
      window.location.href = json.order.checkoutUrl;
    } else {
      router.refresh();
    }
  }

  return (
    <div className="space-y-3">
      {PACKS.map((pack) => (
        <div key={pack.tier} className="flex items-center justify-between gap-3 rounded-lg border p-4">
          <div>
            <p className="font-semibold">{pack.label}</p>
            <p className="text-sm text-muted-foreground">
              {pack.slots} listing{pack.slots === 1 ? "" : "s"} at a time ·{" "}
              {pack.billing === "monthly" ? "monthly" : "one-time"}
            </p>
          </div>
          <Button className="h-11" disabled={busy === pack.tier} onClick={() => buy(pack.tier)}>
            {busy === pack.tier ? "Starting…" : hasActivePack ? "Switch to this pack" : "Add this pack"}
          </Button>
        </div>
      ))}
      <p className="text-sm text-muted-foreground">
        The total for the pack you pick is shown at checkout, before you pay — nothing is charged here.
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

export function VerifyPaymentButton({ orderId, accessToken }: { orderId: number; accessToken: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function verify() {
    setBusy(true);
    setNote("");
    const res = await fetch("/api/builder/orders/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, accessToken }),
    });
    const json = (await res.json()) as { ok: boolean; verified?: boolean; detail?: string; error?: string };
    setBusy(false);
    if (json.ok && json.verified) {
      router.refresh();
    } else {
      setNote(json.detail ?? json.error ?? "Payment not verified yet.");
    }
  }

  return (
    <div className="space-y-1">
      <Button variant="outline" className="h-11" disabled={busy} onClick={verify}>
        {busy ? "Checking…" : "I've paid — verify my payment"}
      </Button>
      {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
    </div>
  );
}
