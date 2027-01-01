"use client";

import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { hostPerformingLine } from "@/lib/builder/host-packet";

interface AdminData {
  accounts: Record<string, unknown>[];
  orders: Record<string, unknown>[];
  submissions: Record<string, unknown>[];
  leads: Record<string, unknown>[];
  activity: Record<string, unknown>[];
  followupJobs?: Record<string, unknown>[];
}

function str(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return "";
}

function money(v: unknown): string {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? `$${n.toLocaleString()}` : "—";
}

export function AdminClient() {
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [openPacket, setOpenPacket] = useState<number | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/builder/admin");
    const json = (await res.json()) as { ok: boolean; error?: string } & AdminData;
    if (json.ok) {
      setData(json);
    } else {
      setError(json.error ?? "Could not load the admin portal.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(body: Record<string, unknown>) {
    setNote("");
    const res = await fetch("/api/builder/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { ok: boolean; error?: string; detail?: string; ghlDetail?: string };
    if (json.ok) {
      setNote(json.ghlDetail ?? json.detail ?? "Done.");
      await load();
    } else {
      setNote(json.error ?? "That didn't work.");
    }
  }

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!data) return <p className="text-sm text-muted-foreground">Loading the back office…</p>;

  return (
    <div className="space-y-6 pb-10">
      {note ? <p className="rounded-lg bg-muted px-4 py-2 text-sm">{note}</p> : null}

      <Card>
        <CardHeader><CardTitle>Accounts ({data.accounts.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {data.accounts.map((a) => (
            <div key={str(a.id)} className="rounded-lg border p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{str(a.name)}</span>
                <span className="text-muted-foreground">{str(a.email)}</span>
                {a.isAdmin === true ? <Badge>Admin</Badge> : null}
                {a.kind === "brokerage" ? <Badge variant="secondary">Brokerage</Badge> : null}
              </div>
              <p className="mt-1 text-muted-foreground">
                {str(a.brokerage)} · {str(a.subdomain)}.propertypilot.app · Pack: {a.packActive ? `${str(a.packTier)} (${str(a.slotsUsed)}/${str(a.packSlots)} slots used, ${str(a.slotsSold)} sold)` : "none"} · Sign-ins: {str(a.signInCount)} · Last: {str(a.lastSignInAt).slice(0, 10) || "never"}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Orders ({data.orders.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {data.orders.map((o) => (
            <div key={str(o.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
              <div>
                <span className="font-semibold">#{str(o.id)} · {str(o.label)}</span>{" "}
                <span className="text-muted-foreground">
                  {money(o.price_dollars)} · {str(o.billing)} · {str(o.status)} · checkout: {str(o.checkout_state)}
                </span>
              </div>
              {o.status === "pending_payment" ? (
                <Button className="h-10" onClick={() => act({ action: "mark_order_paid", orderId: Number(o.id) })}>
                  Mark paid
                </Button>
              ) : null}
            </div>
          ))}
          {data.orders.length === 0 ? <p className="text-sm text-muted-foreground">No orders yet.</p> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Submissions ({data.submissions.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {data.submissions.map((s) => {
            const packet = (s.packet ?? {}) as Record<string, unknown>;
            const listing = (packet.listing ?? {}) as Record<string, unknown>;
            const id = Number(s.id);
            return (
              <div key={str(s.id)} className="rounded-lg border p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">#{str(s.id)} · {str(listing.address)}, {str(listing.city)}</span>
                  <Badge variant={s.status === "delivered" ? "default" : "secondary"}>{str(s.status).replace("_", " ")}</Badge>
                  <Badge variant="outline">{str(s.listing_status)}</Badge>
                  {Number(s.revision) > 0 ? <Badge variant="outline">rev {str(s.revision)}</Badge> : null}
                </div>
                <p className="mt-1 text-muted-foreground">
                  {money(listing.price)} · GHL: {str(s.ghl_status)} · Email: {str(s.email_status)}
                  {s.property_code || packet.propertyCode
                    ? ` · House number (Carol code): ${str(s.property_code ?? packet.propertyCode)}`
                    : ""}
                  {(() => {
                    const host = (packet.host ?? {}) as {
                      avatarName?: string; displayName?: string | null;
                      presetName?: string | null; voiceMatchedHostName?: string | null;
                    };
                    const line = hostPerformingLine(host);
                    return line ? ` · Host: ${line}` : "";
                  })()}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <select
                    className="h-10 rounded-lg border border-input bg-background px-2 text-sm"
                    value={str(s.status)}
                    onChange={(e) => act({ action: "set_submission_status", submissionId: id, status: e.target.value })}
                  >
                    <option value="submitted">Submitted</option>
                    <option value="in_production">In production</option>
                    <option value="delivered">Delivered</option>
                  </select>
                  <Button variant="outline" className="h-10" onClick={() => setOpenPacket(openPacket === id ? null : id)}>
                    {openPacket === id ? "Hide packet" : "View packet"}
                  </Button>
                  <Button variant="outline" className="h-10" onClick={() => act({ action: "resync_ghl", submissionId: id })}>
                    Re-send to GHL
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-10 text-destructive"
                    onClick={() => {
                      if (window.confirm(`Delete submission #${id}?`)) void act({ action: "delete_submission", submissionId: id });
                    }}
                  >
                    Delete
                  </Button>
                </div>
                {openPacket === id ? (
                  <pre className="mt-3 max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs">
                    {JSON.stringify(packet, null, 2)}
                  </pre>
                ) : null}
              </div>
            );
          })}
          {data.submissions.length === 0 ? <p className="text-sm text-muted-foreground">No submissions yet.</p> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Buyer leads ({data.leads.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {data.leads.map((l) => (
            <div key={str(l.id)} className="rounded-lg border p-3 text-sm">
              <span className="font-semibold">{str(l.first_name)} {str(l.last_name)}</span>{" "}
              <span className="text-muted-foreground">
                {str(l.email)} · {str(l.phone)} · {str(l.listing_tag)} · {str(l.source)} · GHL: {str(l.ghl_status)} · {str(l.created_at).slice(0, 10)}
              </span>
            </div>
          ))}
          {data.leads.length === 0 ? <p className="text-sm text-muted-foreground">No leads yet.</p> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Follow-up videos ({(data.followupJobs ?? []).length}) · est. cost{" "}
            {money(
              (data.followupJobs ?? []).reduce(
                (sum, j) => sum + (typeof j.cost_cents === "number" ? j.cost_cents / 100 : 0),
                0,
              ),
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            variant="outline"
            className="h-10"
            onClick={async () => {
              setNote("");
              const res = await fetch("/api/builder/followups/run", { method: "POST" });
              const json = (await res.json()) as { ok: boolean; error?: string; detail?: string };
              setNote(json.ok ? "Follow-up processing ran." : (json.detail ?? json.error ?? "Run failed."));
              await load();
            }}
          >
            Run follow-up processing now
          </Button>
          {(data.followupJobs ?? []).map((j) => {
            const sub = data.submissions.find((x) => Number(x.id) === Number(j.submission_id));
            const subPacket = (sub?.packet ?? {}) as Record<string, unknown>;
            const subListing = (subPacket.listing ?? {}) as Record<string, unknown>;
            return (
              <div key={str(j.id)} className="rounded-lg border p-3 text-sm">
                <span className="font-semibold">
                  {str(j.guest_first_name)} {str(j.guest_last_name)}
                </span>{" "}
                <span className="text-muted-foreground">
                  · {str(subListing.address) || `submission #${str(j.submission_id)}`} · {str(j.status)}
                  {j.cost_cents != null ? ` · est. ${money(Number(j.cost_cents) / 100)}` : ""}
                  {j.sent_at ? ` · sent ${str(j.sent_at).slice(0, 16).replace("T", " ")}` : ""}
                  {j.failure_reason ? ` · ${str(j.failure_reason)}` : ""}
                  {j.is_sample === true ? " · SAMPLE" : ""}
                </span>
              </div>
            );
          })}
          {(data.followupJobs ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No follow-up jobs yet.</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
        <CardContent className="space-y-1">
          {data.activity.slice(0, 30).map((a) => (
            <p key={str(a.id)} className="text-sm text-muted-foreground">
              {str(a.created_at).slice(0, 16).replace("T", " ")} · account #{str(a.account_id)} · {str(a.detail)}
            </p>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
