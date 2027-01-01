import Link from "next/link";
import { Mic, Play, QrCode, ShieldCheck, Sparkles } from "lucide-react";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { siteConfig } from "@/lib/config/site";

const features = [
  {
    icon: QrCode,
    title: "One QR code",
    description:
      "Buyers scan once at the front door. No app install, no account, no friction.",
  },
  {
    icon: Mic,
    title: "Natural conversation",
    description:
      "Voice AI that feels like an experienced realtor — concise, professional, helpful.",
  },
  {
    icon: ShieldCheck,
    title: "Honest answers",
    description:
      "The AI never guesses. Unknown information is acknowledged, not invented.",
  },
  {
    icon: Sparkles,
    title: "Qualified leads",
    description:
      "Capture buyer interest, email brochures, and push leads into your CRM automatically.",
  },
];

const steps = [
  "Create a listing and upload property details",
  "Add photos and points of interest",
  "Print the QR code and place it at the entrance",
  "Buyers scan, select their location, and start talking",
  "Receive qualified leads with tour analytics",
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />

      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-accent/20 via-background to-background" />

          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <div className="mx-auto max-w-3xl text-center">
              <p className="mb-4 inline-flex items-center rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
                The always-on guide for every showing
              </p>

              <h1 className="text-4xl font-bold tracking-normal text-foreground sm:text-5xl lg:text-6xl">
                Turn every showing into a{" "}
                <span className="text-primary">conversation that moves buyers forward.</span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
                {siteConfig.description}
              </p>

              <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button size="lg" className="min-w-44" asChild>
                  <Link href={siteConfig.links.signup}>Create your first experience</Link>
                </Button>
                <Button size="lg" variant="outline" className="min-w-44" asChild>
                  <Link href="/talk-to-carol">Talk to Carol — live voice</Link>
                </Button>
                <Button size="lg" variant="outline" className="min-w-44" asChild>
                  <Link href="#how-it-works">See it in action</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="border-t border-border bg-secondary/30 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-normal sm:text-4xl">
                Built for buyers. Designed for agents.
              </h2>
              <p className="mt-4 text-muted-foreground">
                PropertyPilot reduces repetitive questions, increases engagement,
                and delivers measurable results.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => (
                <Card key={feature.title} className="border-border/60 shadow-sm">
                  <CardHeader>
                    <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-accent/20 text-primary">
                      <feature.icon className="size-5" aria-hidden />
                    </div>
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm leading-relaxed">
                      {feature.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
              <div>
                <h2 className="text-3xl font-bold tracking-normal sm:text-4xl">
                  From listing to lead in minutes
                </h2>
                <p className="mt-4 text-muted-foreground">
                  Realtors create an AI property tour in under 15 minutes. Buyers
                  scan one QR code and immediately begin speaking with the AI.
                </p>
                <Button className="mt-8" asChild>
                  <Link href={siteConfig.links.signup}>Create your first tour</Link>
                </Button>
              </div>

              <ol className="space-y-4">
                {steps.map((step, index) => (
                  <li
                    key={step}
                    className="flex gap-4 rounded-xl border border-border bg-card p-4 shadow-sm"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                      {index + 1}
                    </span>
                    <span className="pt-1 text-sm leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="meet-carol" className="border-t border-border py-20">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-3xl font-bold tracking-normal sm:text-4xl">
              Meet Carol — and talk to her, right now
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Carol is PropertyPilot's AI assistant. She answers buyers inside a
              tour, and she answers our phone line at (239) 372-5111. This is
              her, live in your browser — ask her about pricing, the demo
              homes, or how the tours work.
            </p>
            <Button size="lg" className="mt-8 min-w-52" asChild>
              <Link href="/talk-to-carol">
                <Mic className="mr-2 size-4" aria-hidden />
                Talk to Carol
              </Link>
            </Button>
          </div>
        </section>

        <section id="follow-up" className="border-t border-border bg-secondary/30 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
              <div>
                <p className="mb-4 inline-flex items-center rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground shadow-sm">
                  New — the follow-up demo
                </p>
                <h2 className="text-3xl font-bold tracking-normal sm:text-4xl">
                  The open house ends. <span className="text-primary">Your follow-up doesn&rsquo;t.</span>
                </h2>
                <p className="mt-4 leading-relaxed text-muted-foreground">
                  Every visitor signs in on the digital guest roster, and their
                  details go straight to your CRM. Then watch what lands in
                  each guest&rsquo;s inbox: a personal video message from you —
                  recorded once, personalised with their name and the home they
                  visited — in a branded email, timed for right after the open
                  house, that evening, or the next morning.
                </p>
                <ol className="mt-6 space-y-3 text-sm leading-relaxed">
                  <li className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">1</span>
                    <span className="pt-0.5">Guests sign in on the digital roster — name and email, no paper sheet.</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">2</span>
                    <span className="pt-0.5">Their details land in your CRM, tagged with the property they visited.</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">3</span>
                    <span className="pt-0.5">Each guest gets a personal video in their inbox — &ldquo;Hi, George. Thanks for visiting&rdquo; — see the 84-second demo.</span>
                  </li>
                </ol>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Button size="lg" asChild>
                    <Link href="/email-demo">
                      <Play className="mr-2 size-4" aria-hidden />
                      Watch the follow-up demo
                    </Link>
                  </Button>
                  <Button size="lg" variant="outline" asChild>
                    <Link href="/book-a-demo">Book a live demo</Link>
                  </Button>
                </div>
              </div>

              <div>
              <Link
                href="/email-demo"
                className="group relative block overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
                aria-label="Watch the open house follow-up demo video"
              >
                <img
                  src="https://kctnaksisybxpsikbonz.supabase.co/storage/v1/object/public/audio-pages/propertypilot/email-demo-poster.jpg"
                  alt="A PropertyPilot host recording a personal video follow-up for open house guests"
                  className="aspect-video w-full object-cover"
                  loading="lazy"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition group-hover:bg-black/35">
                  <span className="flex size-16 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg">
                    <Play className="ml-1 size-7" aria-hidden />
                  </span>
                </span>
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-5 pb-4 pt-10 text-left text-sm font-medium text-white">
                  84 seconds — see the follow-up demo
                </span>
              </Link>
              <p className="mt-3 text-center text-sm text-muted-foreground">
                Demo filmed with sample guest details.
              </p>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="border-t border-border bg-primary py-20 text-primary-foreground">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-3xl font-bold tracking-normal sm:text-4xl">
              Ready to transform your showings?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-primary-foreground/80">
              Join listing agents, brokerages, and builders who use PropertyPilot
              to differentiate their marketing and qualify better leads.
            </p>
            <Button
              size="lg"
              variant="secondary"
              className="mt-8 bg-accent text-accent-foreground hover:bg-accent/90"
              asChild
            >
              <Link href={siteConfig.links.signup}>Get started today</Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="mt-8 ml-3 border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
              asChild
            >
              <Link href="/book-a-demo">Book a live demo</Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

