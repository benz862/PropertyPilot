import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, Mic } from "lucide-react";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Open House Follow-Up Demo — PropertyPilot",
  description:
    "Watch how PropertyPilot turns an open house guest list into personal video follow-ups, emailed to every visitor at the time you choose.",
};

const VIDEO_SRC =
  "https://kctnaksisybxpsikbonz.supabase.co/storage/v1/object/public/audio-pages/propertypilot/email-demo.mp4";
const POSTER_SRC =
  "https://kctnaksisybxpsikbonz.supabase.co/storage/v1/object/public/audio-pages/propertypilot/email-demo-poster.jpg";

export default function EmailDemoPage() {
  return (
    <>
      <SiteHeader />

      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-accent/20 via-background to-background" />
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="text-center">
              <p className="mb-4 inline-flex items-center rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
                Demo — open house follow-up
              </p>
              <h1 className="text-4xl font-bold tracking-normal text-foreground sm:text-5xl">
                Every guest gets a <span className="text-primary">personal video</span> after the open house
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
                Visitors sign in on the digital guest roster. Their details land
                in your CRM — and each one receives a branded email with a
                personal video message from you, delivered at the time you
                choose. No recording twenty separate videos.
              </p>
            </div>

            <div className="mt-10 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <video
                className="aspect-video w-full"
                controls
                preload="auto"
                playsInline
                poster={POSTER_SRC}
                src={VIDEO_SRC}
              >
                Your browser does not support the video tag.
              </video>
            </div>

            <p className="mt-4 text-center text-sm text-muted-foreground">
              84 seconds. Filmed with sample guest details — the follow-up
              concept, shown end to end.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" className="min-w-52" asChild>
                <Link href="/book-a-demo">
                  <CalendarCheck className="mr-2 size-4" aria-hidden />
                  Book your live demo
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="min-w-52" asChild>
                <Link href="/talk-to-carol">
                  <Mic className="mr-2 size-4" aria-hidden />
                  Talk to Carol — live voice
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
