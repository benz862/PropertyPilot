import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck, ClipboardList, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getTour } from "@/data/members";
import { resolveMember } from "@/lib/builder/member-pages";

/**
 * The generic member tour page: /members/<name>/tour/<slug> (rewritten
 * from <name>.propertypilot.app/tour/<slug>). Member + tour resolve
 * through the registry bridge (builder data first, static registry as
 * fallback), so a Tour Builder submission gets its tour page
 * automatically. The hand-built demo tour keeps its own bespoke page —
 * the static segment wins over this dynamic one for its slug.
 *
 * Builder tours arrive with photos in their packet; hosted video URLs
 * are attached by production, so a room with no video yet shows its
 * photo in the same frame instead of a broken player.
 */
export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ member: string; tour: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { member, tour: slug } = await params;
  const found = await resolveMember(member);
  const tour = found ? getTour(found, slug) : undefined;
  if (!found || !tour) {
    return { title: "Home tour · PropertyPilot" };
  }
  if (tour.ended) {
    return { title: "This tour has ended · PropertyPilot" };
  }
  return {
    title: `${tour.address}, ${tour.city} — Video Tour · ${found.agentName}`,
    description: `${tour.headline} ${tour.price} · ${tour.beds} bed / ${tour.baths} bath / ${tour.sqft} sq ft in ${tour.city}, ${tour.state}. Watch the full video tour with ${found.agentName} of ${found.brokerage}.`,
  };
}

export default async function MemberTourPage({ params }: PageProps) {
  const { member, tour: slug } = await params;
  const found = await resolveMember(member);
  if (!found) {
    notFound();
  }
  const tour = getTour(found, slug);
  if (!tour) {
    notFound();
  }

  // A sold tour serves as a showcase for 90 days, then stops: no
  // videos, photos, facts or booking — just the ended notice. (This is
  // a page, not a route handler, so it renders with a 200; the tour
  // content itself is never sent.)
  if (tour.ended) {
    return (
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
          <Link
            href="/"
            className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            ← More tours from {found.agentName}
          </Link>

          <header className="mt-6">
            <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
              {found.agentName} · {found.brokerage}
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-normal text-foreground sm:text-4xl">
              This tour has ended
            </h1>
            <p className="mt-3 text-lg text-muted-foreground">
              {tour.address} · {tour.city}, {tour.state} {tour.zip}
            </p>
          </header>

          <p className="mt-8 max-w-md leading-relaxed text-muted-foreground">
            This home has sold, and its video tour is no longer available.
            For {found.agentName}&apos;s current listings, see the tours on
            their page — or call {found.phoneDisplay}.
          </p>

          <footer className="mt-10">
            <p className="text-xs text-muted-foreground">
              Video tour by PropertyPilot
            </p>
          </footer>
        </div>
      </main>
    );
  }

  const houseNumber = tour.address.match(/^\d+/)?.[0] ?? "";

  return (
    <main className="flex-1">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <Link
          href="/"
          className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          ← More tours from {found.agentName}
        </Link>

        <header className="mt-6">
          <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
            {found.agentName} · {found.brokerage}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-normal text-foreground sm:text-4xl">
            {tour.headline}
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            {tour.address} · {tour.city}, {tour.state} {tour.zip}
          </p>
          {tour.price ? (
            <p className="mt-2 text-3xl font-bold text-primary">{tour.price}</p>
          ) : null}
        </header>

        <div className="mx-auto mt-8 max-w-sm overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {tour.welcomeVideoSrc ? (
            <video
              className="aspect-[9/16] w-full bg-black object-cover"
              controls
              preload="none"
              playsInline
              poster={tour.heroPhotoSrc || undefined}
              src={tour.welcomeVideoSrc}
            >
              Your browser does not support the video tag.
            </video>
          ) : tour.heroPhotoSrc ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={tour.heroPhotoSrc}
              alt={`${tour.address}, ${tour.city}`}
              className="aspect-[9/16] w-full object-cover"
            />
          ) : null}
        </div>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          Start with the welcome tour, then walk room by room below.
        </p>
        {tour.carolPhone ? (
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Questions about this home? Talk to Carol: {tour.carolPhone}
            {houseNumber
              ? ` — say the address, or house number ${houseNumber}.`
              : " — just say the address."}
          </p>
        ) : null}

        {tour.features.length > 0 ? (
          <section aria-label="Listing facts" className="mt-10">
            <h2 className="text-xl font-semibold text-foreground">
              The home at a glance
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {tour.features.map((fact) => (
                <div
                  key={fact.label}
                  className="rounded-xl border border-border bg-card px-4 py-3 shadow-sm"
                >
                  <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {fact.label}
                  </dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {tour.rooms.map((room) => (
          <section key={room.name} aria-label={room.name} className="mt-12">
            <h2 className="text-xl font-semibold text-foreground">
              {room.name}
            </h2>
            <div className="mx-auto mt-4 max-w-sm overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              {room.videoSrc ? (
                <video
                  className="aspect-[9/16] w-full bg-black object-cover"
                  controls
                  preload="none"
                  playsInline
                  poster={room.posterSrc || undefined}
                  src={room.videoSrc}
                >
                  Your browser does not support the video tag.
                </video>
              ) : room.posterSrc ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={room.posterSrc}
                  alt={room.name}
                  className="aspect-[9/16] w-full object-cover"
                  loading="lazy"
                />
              ) : null}
            </div>
          </section>
        ))}

        <section className="mt-14 rounded-2xl border border-border bg-secondary px-5 py-8 text-center sm:px-8">
          <h2 className="text-2xl font-bold text-foreground">
            Book your private showing
          </h2>
          <p className="mx-auto mt-3 max-w-md leading-relaxed text-muted-foreground">
            Pick a time online and it lands straight on {found.agentName}&apos;s
            calendar — or call or text {found.agentName} at {found.phoneDisplay}{" "}
            to see this home in person.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" className="min-w-52" asChild>
              <a
                href={`https://${found.subdomain}.propertypilot.app/book?tour=${tour.slug}`}
              >
                <CalendarCheck className="mr-2 size-4" aria-hidden />
                Book your private showing
              </a>
            </Button>
            <Button size="lg" variant="outline" className="min-w-52" asChild>
              <a href={tour.guestbookUrl} target="_blank" rel="noreferrer">
                <ClipboardList className="mr-2 size-4" aria-hidden />
                Sign the guestbook
              </a>
            </Button>
          </div>
          <p className="mt-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Phone className="size-4" aria-hidden />
            {found.phoneDisplay}
          </p>
        </section>

        <footer className="mt-10 text-center">
          {tour.isDemo ? (
            <p className="text-xs text-muted-foreground">
              Demo listing — shown for demonstration purposes only. Not an
              offer to sell.
            </p>
          ) : null}
          <p className="mt-2 text-xs text-muted-foreground">
            Video tour by PropertyPilot
          </p>
        </footer>
      </div>
    </main>
  );
}
