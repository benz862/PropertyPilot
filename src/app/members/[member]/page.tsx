import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bath, BedDouble, Mail, Phone, Play, Ruler } from "lucide-react";

import { Button } from "@/components/ui/button";
import { members } from "@/data/members";
import { resolveMember } from "@/lib/builder/member-pages";


export function generateStaticParams() {
  return members.map((m) => ({ member: m.subdomain }));
}

interface PageProps {
  params: Promise<{ member: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { member } = await params;
  const found = await resolveMember(member);
  if (!found) {
    return { title: "Member tours · PropertyPilot" };
  }
  return {
    title: `${found.agentName} · ${found.brokerage}`,
    description: `Video home tours from ${found.agentName} of ${found.brokerage}, powered by PropertyPilot.`,
  };
}

export default async function MemberHomePage({ params }: PageProps) {
  const { member } = await params;
  const found = await resolveMember(member);
  if (!found) {
    notFound();
  }

  return (
    <main className="flex-1">
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-accent/20 via-background to-background" />
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="text-center">
            <p className="mb-4 inline-flex items-center rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
              {found.brokerage}
            </p>
            <h1 className="text-4xl font-bold tracking-normal text-foreground sm:text-5xl">
              {found.agentName}
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Watch a full video tour of each home — welcome walk-through first,
              then room by room.
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" className="min-w-44" asChild>
                <a href={found.phoneHref}>
                  <Phone className="mr-2 size-4" aria-hidden />
                  {found.phoneDisplay}
                </a>
              </Button>
              <Button size="lg" variant="outline" className="min-w-44" asChild>
                <a href={`mailto:${found.email}`}>
                  <Mail className="mr-2 size-4" aria-hidden />
                  Email me
                </a>
              </Button>
            </div>
          </div>

          <div className="mt-12 grid gap-6">
            {found.tours.map((tour) => (
              <article
                key={tour.slug}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={tour.heroPhotoSrc}
                  alt={`${tour.address}, ${tour.city}`}
                  className="aspect-video w-full object-cover"
                  loading="lazy"
                />
                <div className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-xl font-semibold text-foreground">
                      {tour.address}
                    </h2>
                    <p className="text-xl font-bold text-primary">
                      {tour.price}
                    </p>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {tour.city}, {tour.state} {tour.zip}
                  </p>
                  <p className="mt-3 leading-relaxed text-muted-foreground">
                    {tour.headline}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <BedDouble className="size-4" aria-hidden />
                      {tour.beds} bd
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Bath className="size-4" aria-hidden />
                      {tour.baths} ba
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Ruler className="size-4" aria-hidden />
                      {tour.sqft} sq ft
                    </span>
                  </div>
                  {tour.ended ? (
                    <p className="mt-5 text-sm font-medium text-muted-foreground">
                      This tour has ended — the home has sold.
                    </p>
                  ) : (
                    <Button className="mt-5 w-full sm:w-auto" asChild>
                      <Link href={`/tour/${tour.slug}`}>
                        <Play className="mr-2 size-4" aria-hidden />
                        Watch the tour
                      </Link>
                    </Button>
                  )}
                  {tour.isDemo ? (
                    <p className="mt-4 text-xs text-muted-foreground">
                      Demo listing — fictional property, shown for demonstration
                      purposes.
                    </p>
                  ) : null}
                </div>
              </article>
            ))}
          </div>

          <p className="mt-12 text-center text-xs text-muted-foreground">
            Video tours by PropertyPilot
          </p>
        </div>
      </section>
    </main>
  );
}
