import Link from "next/link";
import { redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TourCardActions } from "@/components/builder/tour-card-actions";
import { slotReading } from "@/lib/builder/allocation";
import { getCurrentAccount } from "@/lib/builder/auth";
import { guestbookUrl, packByTier, tourPageUrl } from "@/lib/builder/config";
import { countUpcomingShowings } from "@/lib/builder/calendar";
import { followupCountsBySubmission } from "@/lib/builder/followups";
import {
  type ListingInput,
  brokerageSlotSplit,
  isSoldExpired,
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
  if (!account) redirect("/login");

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
    // The header reading: a seat reads against its own allocation,
    // everyone else against the pack (family usage). Exact form:
    // "X of Y slots" — used of total.
    const isSeat = account.parent_id !== null;
    const seatUsed = submissions.filter(
      (s) => s.listing_status === "active" && s.account_id === account.id,
    ).length;
    const reading = slotReading({
      isSeat,
      familyUsed: usage.used,
      packSlots: owner.pack_slots,
      seatUsed,
      seatAllocated: account.allocated_slots ?? 0,
    });
    const firstName = (account.name ?? "").trim().split(/\s+/)[0] ?? "";
    const split =
      account.kind === "brokerage" && !isSeat
        ? await brokerageSlotSplit(owner).catch(() => null)
        : null;
    const slotsExhausted = !owner.pack_active || reading.total - reading.used <= 0;

    body = (
      <div className="space-y-6 pb-10">
        {/* Greeting and the slot reading, together at the very top. */}
        <div className="flex flex-wrap items-end justify-between gap-2 pt-2">
          <div>
            <p className="text-2xl font-bold">
              Welcome back{firstName ? `, ${firstName}` : ""}
            </p>
            <p className="text-sm text-muted-foreground">
              {account.name}
              {account.brokerage ? ` · ${account.brokerage}` : ""}
            </p>
          </div>
          {owner.pack_active ? (
            <p className="text-right text-lg font-semibold leading-tight">
              {reading.used} of {reading.total} slots
              <span className="block text-xs font-normal text-muted-foreground">
                {isSeat ? "Your allocated share of the team pack" : pack ? pack.label : ""}
              </span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">No active pack yet</p>
          )}
        </div>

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
                <strong>{reading.used} of {reading.total} slots</strong> · {pack.label}
                {isSeat
                  ? <> · allocated to you by {owner.brokerage || owner.name}</>
                  : <>{usage.sold > 0 ? ` · ${usage.sold} sold` : ""} · {usage.remaining} left in the pack</>}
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

        {/* Brokerage owners see the split: who holds what, and what's left. */}
        {split && split.packSlots > 1 ? (
          <div className="space-y-2 rounded-xl border px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">
                Team slots — {split.allocatedTotal} of {split.packSlots} allocated
              </p>
              <Link href="/builder/seats" className="font-medium text-primary underline">
                Manage seats &amp; slots
              </Link>
            </div>
            {split.rows.length === 0 ? (
              <p className="text-muted-foreground">No agents yet — every slot is unallocated.</p>
            ) : (
              split.rows.map((r) => (
                <div key={r.seatId} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {r.name} <span className="text-muted-foreground">({r.email})</span>
                  </span>
                  <span className="font-medium">{r.used} of {r.allocated} slots</span>
                </div>
              ))
            )}
            <p className="text-muted-foreground">
              Unallocated: {split.unallocated} slot{split.unallocated === 1 ? "" : "s"} — yours to assign or use.
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <h2 className="text-xl font-bold">My Tours</h2>
          <Button asChild className="h-11">
            <Link href={slotsExhausted ? "/builder/orders" : "/builder/new"}>
              {slotsExhausted ? "Buy another pack" : "+ New tour"}
            </Link>
          </Button>
        </div>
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
                        {isSoldExpired(s)
                          ? "Ended"
                          : s.listing_status === "sold"
                            ? "Sold"
                            : "Active"}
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
