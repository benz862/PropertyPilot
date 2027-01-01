import { redirect } from "next/navigation";

import { Card, CardContent } from "@/components/ui/card";
import { getCurrentAccount } from "@/lib/builder/auth";
import {
  followupJobsByLead,
  followupStatusDisplay,
} from "@/lib/builder/followups";
import { listLeadsForAccount } from "@/lib/builder/service";

export const dynamic = "force-dynamic";

export default async function BuilderLeadsPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/builder/login");
  const leads = await listLeadsForAccount(account);
  const jobsByLead = await followupJobsByLead(
    leads.filter((l) => l.source === "guestbook").map((l) => l.id),
  );

  return (
    <div className="space-y-4 pb-10">
      <h1 className="text-2xl font-bold">Buyer leads</h1>
      <p className="text-sm text-muted-foreground">
        Everyone who signed your guestbook or answered a tour's call to action. These are the people
        your tours work for — follow up while the showing is fresh.
      </p>
      {leads.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground">
            No leads yet. Share your tour link and put the guestbook sign out at your next showing.
          </CardContent>
        </Card>
      ) : (
        leads.map((lead) => (
          <Card key={lead.id}>
            <CardContent className="space-y-1 pt-4">
              <p className="font-semibold">
                {lead.first_name} {lead.last_name}
              </p>
              <p className="text-sm text-muted-foreground">
                {lead.email || "—"} · {lead.phone || "—"}
              </p>
              <p className="text-xs text-muted-foreground">
                {lead.listing_tag || "General"} · via {lead.source} ·{" "}
                {new Date(lead.created_at).toLocaleString()} · CRM sync: {lead.ghl_status}
              </p>
              {lead.source === "guestbook" ? (
                <p className="flex items-center gap-2 pt-1 text-xs">
                  {(() => {
                    const job = jobsByLead.get(lead.id) ?? null;
                    const display = followupStatusDisplay(job);
                    return (
                      <>
                        <span className={`inline-block size-2.5 rounded-full ${display.dotClass}`} aria-hidden />
                        <span>
                          {display.label}
                          {job?.status === "sent" && job.sent_at
                            ? ` · ${new Date(job.sent_at).toLocaleString()}`
                            : ""}
                        </span>
                      </>
                    );
                  })()}
                </p>
              ) : null}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
