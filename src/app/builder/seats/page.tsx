import { redirect } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AddSeatForm } from "@/components/builder/seats-client";
import { getCurrentAccount } from "@/lib/builder/auth";
import { builderDb } from "@/lib/builder/db";

export const dynamic = "force-dynamic";

export default async function BuilderSeatsPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/builder/login");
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

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold">Team seats</h1>
        <p className="text-sm text-muted-foreground">
          Each seat is its own sign-in under {account.brokerage || "your brokerage"}, sharing your
          branding, your {account.personal_subdomain}.propertypilot.app address and your pack's slots.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>Seats ({seats.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {seats.length === 0 ? (
            <p className="text-sm text-muted-foreground">No seats yet — add your first agent below.</p>
          ) : (
            seats.map((s) => (
              <div key={s.id} className="rounded-lg border p-3 text-sm">
                <p className="font-semibold">{s.name}</p>
                <p className="text-muted-foreground">
                  {s.email} · {s.phone || "—"} · sign-ins: {s.sign_in_count}
                </p>
              </div>
            ))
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
