import Link from "next/link";
import { redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TourCardActions } from "@/components/builder/tour-card-actions";
import { getCurrentAccount } from "@/lib/builder/auth";
import { guestbookUrl, packByTier, tourPageUrl } from "@/lib/builder/config";
import { countUpcomingShowings } from "@/lib/builder/calendar";
import { followupCountsBySubmission } from "@/lib/builder/followups";
import {
  type ListingInput,
  listLeadsForAccount,
  listMySubmissions,
  packOwner,
  slotUsage,
} from "@/lib/builder/service";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  submitted: "Submitted",
  in_production: "In production",
  delivered: "Delivered",
};

export default async function BuilderDashboardPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/builder/login");

  let body: React.ReactNode;
  try {
    const owner = await packOwner(account);
    const [usage, submissions, leads] = await Promise.all([
      slotUsage(owner),
      listMySubmissions(account),
      listLeadsForAccount(account),
    ]);
    const followupCounts = await followupCountsBySubmission(submissions.map((s) => s.id));
    const showings = await countUpcomingShowings(account.id).catch(() => ({
      count: 0,
      next: null,
    }));
    const pack = packByTier(owner.pack_tier);
    const leadCountBySubmission = new Map<number, number>();
    for (const lead of leads) {
      if (lead.submission_id) {
        leadCountBySubmission.set(
          lead.submission_id,
          (leadCountBySubmission.get(lead.submission_id) ?? 0) + 1,
        );
      }
    }
    const slotsExhausted = !owner.pack_active || usage.remaining <= 0;

    body = (
      <div className="space-y-4 pb-10">
        {/* Buyer leads get top billing — they are why realtors renew. */}
        <Link href="/builder/leads" className="block">
          <div className="flex items-center justify-between rounded-xl bg-primary px-4 py-3 text-primary-foreground">
            <div>
              <p className="text-lg font-bold">
                {leads.length} buyer lead{leads.length === 1 ? "" : "s"}
              </p>
              <p className="text-sm opacity-90">From your guestbook and tour calls to action</p>
            </div>
            <span className="text-2xl" aria-hidden>→</span>
          </div>
        </Link>

        {/* Showings strip, beside the leads strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm">
          <span>
            <span className="font-semibold">Showings:</span> {showings.count} upcoming
            {showings.next
              ? ` · next ${new Date(showings.next.starts_at).toLocaleString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}`
              : ""}
          </span>
          <span className="flex gap-3">
            <Link href="/builder/calendar" className="font-medium text-primary underline">
              Your calendar
            </Link>
            <Link href="/builder/settings" className="font-medium text-primary underline">
              Calendar settings
            </Link>
          </span>
        </div>

        {/* Slim pack bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3">
          <p className="text-sm">
            {owner.pack_active && pack ? (
              <>
                <strong>{pack.label}</strong> · {usage.used} of {owner.pack_slots} slots used
                {usage.sold > 0 ? ` · ${usage.sold} sold` : ""} · {usage.remaining} left
              </>
            ) : (
              <span>No active pack yet — pick one to start building tours.</span>
            )}
          </p>
          {slotsExhausted ? (
            <Button asChild className="h-11">
              <Link href="/builder/orders">{owner.pack_active ? "Buy another pack" : "Choose a pack"}</Link>
            </Button>
          ) : (
            <Button asChild className="h-11">
              <Link href="/builder/new">+ New tour</Link>
            </Button>
          )}
        </div>

        <h2 className="pt-2 text-xl font-bold">My Tours</h2>
        {submissions.length === 0 ? (
          <Card>
            <CardContent className="space-y-3 pt-6 text-center">
              <p className="text-muted-foreground">No tours yet. Your first one starts with a pack and a listing.</p>
              <Button asChild className="h-12">
                <Link href={slotsExhausted ? "/builder/orders" : "/builder/new"}>
                  {slotsExhausted ? "Choose a pack" : "Build your first tour"}
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {submissions.map((s) => {
              const listing = s.packet.listing as ListingInput;
              const media = (s.packet.media ?? {}) as { welcomePhotoUrl?: string };
              const leadCount = leadCountBySubmission.get(s.id) ?? 0;
              return (
                <Card key={s.id} className="overflow-hidden">
                  {media.welcomePhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={media.welcomePhotoUrl}
                      alt={listing.address}
                      className="aspect-video w-full object-cover"
                    />
                  ) : null}
                  <CardContent className="space-y-3 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{STATUS_LABEL[s.status] ?? s.status}</Badge>
                      <Badge variant={s.listing_status === "sold" ? "secondary" : "outline"}>
                        {s.listing_status === "sold" ? "Sold" : "Active"}
                      </Badge>
                      {s.revision > 0 ? <Badge variant="outline">Revision {s.revision}</Badge> : null}
                      {leadCount > 0 ? (
                        <Link href="/builder/leads">
                          <Badge variant="secondary">{leadCount} lead{leadCount === 1 ? "" : "s"}</Badge>
                        </Link>
                      ) : null}
                    </div>
                    <div>
                      <p className="font-semibold leading-tight">{listing.address}</p>
                      <p className="text-sm text-muted-foreground">
                        {listing.city}, {listing.state} {listing.zip}
                        {listing.price ? ` · $${listing.price.toLocaleString()}` : ""}
                      </p>
                      {(s.packet.voiceAi as { included?: boolean } | undefined)?.included &&
                      (s.property_code ?? (s.packet.propertyCode as string | undefined)) ? (
                        <p className="mt-1 text-sm text-muted-foreground">
                          Carol finds this home by its address — or house number{" "}
                          {s.property_code ?? (s.packet.propertyCode as string)}
                        </p>
                      ) : null}
                    </div>
                    {(() => {
                      const fc = followupCounts.get(s.id);
                      if (!fc && leadCount === 0) return null;
                      return (
                        <p className="text-sm text-muted-foreground">
                          {fc && fc.total > 0 ? (
                            <>
                              Follow-ups: {fc.sent} sent · {fc.waiting} waiting
                              {fc.failed > 0 ? ` · ${fc.failed} failed` : ""} ·{" "}
                            </>
                          ) : null}
                          <Link
                            href={`/builder/tours/${s.id}/followups`}
                            className="font-medium text-primary underline"
                          >
                            Guest follow-ups
                          </Link>
                        </p>
                      );
                    })()}
                    <TourCardActions
                      tour={{
                        id: s.id,
                        status: s.status,
                        listingStatus: s.listing_status,
                        tourUrl: tourPageUrl(account.personal_subdomain, listing.address),
                        guestbookUrl: guestbookUrl(listing),
                      }}
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  } catch (err) {
    body = (
      <Card>
        <CardContent className="space-y-2 pt-6">
          <p className="font-semibold">Your dashboard isn't connected yet</p>
          <p className="text-sm text-muted-foreground">
            The Tour Builder database still needs to be set up on the server
            ({err instanceof Error ? err.message : "database unavailable"}). Your account sign-in
            worked, but tours, orders and leads can't load until that setup is finished.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <h1 className="sr-only">My Tours</h1>
      {body}
    </div>
  );
}
