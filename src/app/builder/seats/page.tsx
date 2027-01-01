import { redirect } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AddSeatForm, SeatAllocationEditor } from "@/components/builder/seats-client";
import { getCurrentAccount } from "@/lib/builder/auth";
import { builderDb } from "@/lib/builder/db";
import { brokerageSlotSplit } from "@/lib/builder/service";

export const dynamic = "force-dynamic";

export default async function BuilderSeatsPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  if (account.kind !== "brokerage") redirect("/builder/dashboard");

  const { data } = await builderDb()
    .from("builder_accounts")
    .select("id, email, name, phone, sign_in_count, last_sign_in_at")
    .eq("parent_id", account.id)
    .order("created_at", { ascending: true });
  const seats = (data ?? []) as {
    id: number; email: string; name: string; phone: string;
    sign_in_count: number; last_sign_in_at: string | null;
  }[];
  const split = await brokerageSlotSplit(account).catch(() => null);
  const rowBySeat = new Map((split?.rows ?? []).map((r) => [r.seatId, r]));
  const multiSlot = account.pack_slots > 1;

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold">Team seats</h1>
        <p className="text-sm text-muted-foreground">
          Each seat is its own sign-in under {account.brokerage || "your brokerage"}, sharing your
          branding, your {account.personal_subdomain}.propertypilot.app address and your pack.
        </p>
      </div>

      {multiSlot && split ? (
        <Card>
          <CardHeader><CardTitle>Slot allocation</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <strong>{split.allocatedTotal} of {split.packSlots} slots</strong> allocated
              {" "}· {split.unallocated} unallocated — the unallocated slots stay yours to
              assign, or to use yourself.
            </p>
            <p className="text-muted-foreground">
              Set each agent&apos;s share below. An agent can only build tours inside their
              own allocation, and the split can never add up to more than the pack.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">
            {account.pack_active
              ? "Slot allocation applies to multi-slot packs — Trio (3), Five (5), Team (10) and Brokerage (25). This pack has a single slot, so there is nothing to split: seats draw on it together."
              : "Activate a multi-slot pack — Trio, Five, Team or Brokerage — and you can split its slots across your agents here, in any mix that adds up to the pack size."}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Seats ({seats.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {seats.length === 0 ? (
            <p className="text-sm text-muted-foreground">No seats yet — add your first agent below.</p>
          ) : (
            seats.map((s) => {
              const row = rowBySeat.get(s.id);
              return (
                <div key={s.id} className="space-y-3 rounded-lg border p-3 text-sm">
                  <div>
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-muted-foreground">
                      {s.email} · {s.phone || "—"} · sign-ins: {s.sign_in_count}
                    </p>
                    {row ? (
                      <p className="mt-1 font-medium">
                        {row.used} of {row.allocated} slots used by this agent
                      </p>
                    ) : null}
                  </div>
                  {multiSlot && row ? (
                    <SeatAllocationEditor
                      seatId={s.id}
                      agentName={s.name}
                      allocated={row.allocated}
                      used={row.used}
                      packSlots={split?.packSlots ?? account.pack_slots}
                    />
                  ) : null}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Add a seat</CardTitle></CardHeader>
        <CardContent>
          <AddSeatForm />
        </CardContent>
      </Card>
    </div>
  );
}
