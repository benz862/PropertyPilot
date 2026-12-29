import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, Phone } from "lucide-react";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { TalkToCarol } from "@/components/marketing/talk-to-carol";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Talk to Carol — PropertyPilot",
  description:
    "Talk live with Carol, PropertyPilot's AI assistant. Ask about the tours, pricing and demo homes — by voice, right in your browser.",
};

export default function TalkToCarolPage() {
  return (
    <>
      <SiteHeader />

      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-accent/20 via-background to-background" />
          <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="text-center">
              <p className="mb-4 inline-flex items-center rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
                Live voice demo
              </p>
              <h1 className="text-4xl font-bold tracking-normal text-foreground sm:text-5xl">
                Talk to <span className="text-primary">Carol</span>
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
                Carol is the voice of PropertyPilot — the same AI assistant who
                answers buyers at a showing and answers this phone line. Ask her
                about the tours, the pricing, or the demo homes. Out loud, in
                your browser.
              </p>
            </div>

            <div className="mt-10">
              <TalkToCarol />
            </div>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" variant="outline" className="min-w-52" asChild>
                <a href="tel:+12393725111">
                  <Phone className="mr-2 size-4" aria-hidden />
                  Call Carol: (239) 372-5111
                </a>
              </Button>
              <Button size="lg" className="min-w-52" asChild>
                <Link href="/book-a-demo">
                  <CalendarCheck className="mr-2 size-4" aria-hidden />
                  Book a live demo
                </Link>
              </Button>
            </div>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              Prefer to try a full tour? The live sample tour is at{" "}
              <a
                className="font-medium text-primary underline-offset-4 hover:underline"
                href="https://pp-rose-quartz.vercel.app/?r=i"
                target="_blank"
                rel="noopener"
              >
                pp-rose-quartz.vercel.app
              </a>{" "}
              — pick a room and tap "Ask by voice".
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
