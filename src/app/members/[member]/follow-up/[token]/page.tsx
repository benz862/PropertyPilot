import { notFound } from "next/navigation";

import { listingAddressLine } from "@/lib/builder/config";
import { getFollowupWatchData } from "@/lib/builder/followups";
import type { ListingInput } from "@/lib/builder/service";

/**
 * The guest's follow-up watch page: /members/<name>/follow-up/<token>
 * (rewritten from <name>.propertypilot.app/follow-up/<token>). The
 * token is unguessable — guests are not members and need no login.
 * Shows the personal video, the property, and the listing agent's
 * contact card with the booking CTA.
 */
export const dynamic = "force-dynamic";

export default async function FollowupWatchPage({
  params,
}: {
  params: Promise<{ member: string; token: string }>;
}) {
  const { member, token } = await params;
  const data = await getFollowupWatchData(token);
  if (!data || data.account.personal_subdomain !== member) notFound();
  const { job, submission } = data;
  const listing = submission.packet.listing as ListingInput;
  const agent = submission.packet.agent as {
    name: string;
    brokerage: string;
    phone: string;
    email: string;
  };
  const media = submission.packet.media as { welcomePhotoUrl?: string } | undefined;

  return (
    <div className="min-h-screen bg-secondary">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <p className="text-lg font-bold tracking-tight">
            Property<span className="text-accent">Pilot</span>
          </p>
          <p className="text-sm text-muted-foreground">A personal note from your visit</p>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        {job.is_sample ? (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
            Sample — this is a demonstration follow-up.
          </p>
        ) : null}
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">
            Hi {job.guest_first_name || "there"} — thanks for visiting
          </h1>
          <p className="text-muted-foreground">{listingAddressLine(listing)}</p>
          {listing.price != null ? (
            <p className="text-lg font-semibold">
              {new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: "USD",
                maximumFractionDigits: 0,
              }).format(listing.price)}
            </p>
          ) : null}
        </div>

        {job.video_url ? (
          <video
            className="aspect-[9/16] w-full rounded-xl bg-black object-cover"
            controls
            playsInline
            poster={media?.welcomePhotoUrl}
            src={job.video_url}
          />
        ) : (
          <div className="rounded-xl border bg-background p-6 text-center text-sm text-muted-foreground">
            Your personal video is being prepared — {agent.name} will email you as
            soon as it is ready.
          </div>
        )}

        <section className="rounded-xl border bg-background p-5">
          <h2 className="font-semibold">{listing.headline}</h2>
          <p className="pt-1 text-sm text-muted-foreground">
            {listing.beds} bd · {listing.baths} ba{listing.sqft ? ` · ${listing.sqft.toLocaleString()} sq ft` : ""}
            {listing.community ? ` · ${listing.community}` : ""}
          </p>
          {listing.keyFeatures ? (
            <p className="pt-2 text-sm">{listing.keyFeatures}</p>
          ) : null}
        </section>

        <section className="rounded-xl border bg-background p-5">
          <h2 className="font-semibold">Your agent</h2>
          <p className="pt-1 text-sm">
            {agent.name} · {agent.brokerage}
          </p>
          <p className="text-sm text-muted-foreground">
            {agent.phone} · {agent.email}
          </p>
          <a
            href={`tel:${agent.phone.replace(/[^+\d]/g, "")}`}
            className="mt-4 inline-flex h-11 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground"
          >
            Call or text {agent.name.split(" ")[0]} at {agent.phone} to book your private showing
          </a>
        </section>
      </main>
    </div>
  );
}
