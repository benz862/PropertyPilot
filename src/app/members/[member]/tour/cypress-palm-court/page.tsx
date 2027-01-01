import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck, ClipboardList, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getMember, getTour, members } from "@/data/members";

export const dynamicParams = false;

export function generateStaticParams() {
  return members.map((m) => ({ member: m.subdomain }));
}

const TOUR_SLUG = "cypress-palm-court";

interface PageProps {
  params: Promise<{ member: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { member } = await params;
  const found = getMember(member);
  const tour = found ? getTour(found, TOUR_SLUG) : undefined;
  if (!found || !tour) {
    return { title: "Home tour · PropertyPilot" };
  }
  return {
    title: `${tour.address}, ${tour.city} — Video Tour · ${found.agentName}`,
    description: `${tour.headline} ${tour.price} · ${tour.beds} bed / ${tour.baths} bath / ${tour.sqft} sq ft in ${tour.city}, ${tour.state}. Watch the full video tour with ${found.agentName} of ${found.brokerage}.`,
  };
}

export default async function CypressPalmCourtTourPage({ params }: PageProps) {
  const { member } = await params;
  const found = getMember(member);
  if (!found) {
    notFound();
  }
  const tour = getTour(found, TOUR_SLUG);
  if (!tour) {
    notFound();
  }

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
          <p className="mt-2 text-3xl font-bold text-primary">{tour.price}</p>
        </header>

        <div className="mx-auto mt-8 max-w-sm overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <video
            className="aspect-[9/16] w-full bg-black object-cover"
            controls
            preload="none"
            playsInline
            poster={tour.heroPhotoSrc}
            src={tour.welcomeVideoSrc}
          >
            Your browser does not support the video tag.
          </video>
        </div>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          Start with the welcome tour, then walk room by room below.
        </p>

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

        {tour.rooms.map((room) => (
          <section key={room.name} aria-label={room.name} className="mt-12">
            <h2 className="text-xl font-semibold text-foreground">
              {room.name}
            </h2>
            <div className="mx-auto mt-4 max-w-sm overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <video
                className="aspect-[9/16] w-full bg-black object-cover"
                controls
                preload="none"
                playsInline
                poster={room.posterSrc}
                src={room.videoSrc}
              >
                Your browser does not support the video tag.
              </video>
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
                href={`https://${found.subdomain}.propertypilot.app/book?tour=${TOUR_SLUG}`}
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
              Demo listing — 14108 Cypress Palm Court is a fictional property,
              shown for demonstration purposes only. Not an offer to sell.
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
