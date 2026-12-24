import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = {
  title: "Book a Live Demo — PropertyPilot",
  description:
    "Book a free 30-minute live PropertyPilot demo. See a real voice-AI property tour, hear Carol the AI guide, and get your pricing questions answered.",
};

const BOOKING_URL =
  "https://api.leadconnectorhq.com/widget/booking/VQ2Qhwuu1TCyiV7vxC95";
const WATCH_URL =
  "https://benz862.github.io/skillbinder-audio/propertypilot-promo/";

export default function BookADemoPage() {
  return (
    <>
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <p className="mb-4 inline-flex items-center rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
              Free · 30 minutes · Video call
            </p>
            <h1 className="text-4xl font-bold tracking-normal sm:text-5xl">
              Book a live PropertyPilot demo
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
              Pick a time below and we will walk you through a real PropertyPilot
              tour on a live listing — the welcome video, the room tours, and
              Carol, the voice AI guide buyers talk to. Bring one of your own
              listings and we will show you exactly what your buyers would
              experience.
            </p>
          </div>

          <div className="mx-auto mt-10 grid max-w-4xl gap-4 text-left sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="font-semibold">See the tour</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                A welcome video and guided room tours, started from one QR code
                — no app, no account for buyers.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="font-semibold">Hear the voice AI</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Buyers ask questions out loud and get answers only from your
                approved listing facts — never a guess.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="font-semibold">Pricing, answered</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Packs, Voice AI, white label and done-for-you — with the math
                shown for your number of listings.
              </p>
            </div>
          </div>

          <p className="mt-8 text-center text-sm text-muted-foreground">
            In a hurry?{" "}
            <Link href={WATCH_URL} className="font-medium text-primary underline">
              Watch the full demo video first
            </Link>{" "}
            — or call Carol, our AI guide, any time at{" "}
            <Link href="tel:+12393725111" className="font-medium text-primary underline">
              +1 (239) 372-5111
            </Link>
            .
          </p>

          <div className="mx-auto mt-8 max-w-4xl overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <iframe
              src={BOOKING_URL}
              title="Book a PropertyPilot demo"
              style={{ width: "100%", height: "900px", border: "none" }}
              scrolling="yes"
            />
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Demos run Monday to Friday, 9 AM to 5 PM Eastern. You will get a
            confirmation email with the video-call link, and a reminder before
            your demo. Questions? Email{" "}
            <Link
              href="mailto:hello@propertypilot.app"
              className="font-medium text-primary underline"
            >
              hello@propertypilot.app
            </Link>
            .
          </p>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
