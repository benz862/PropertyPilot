import Link from "next/link";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentAccount, isAdmin } from "@/lib/builder/auth";
import { PACKS, VOICE_AI_PRICE_DOLLARS, WHITE_LABEL_PRICE_DOLLARS } from "@/lib/builder/config";

export const dynamic = "force-dynamic";

export default async function BuilderLandingPage() {
  const account = await getCurrentAccount();
  // The split that keeps pricing public-only: signed-in members never
  // see this pricing page — they land on their dashboard (admins on
  // the admin view). Pricing lives here, in the public buy flow, and
  // nowhere in the signed-in member path.
  if (account) redirect(isAdmin(account) ? "/builder/admin" : "/builder/dashboard");

  return (
    <div className="space-y-8 pb-10">
      <section className="space-y-3 pt-4 text-center">
        <h1 className="text-3xl font-bold sm:text-4xl">Build a video tour for your next listing</h1>
        <p className="mx-auto max-w-xl text-muted-foreground">
          Every pack includes a welcome video, up to four room videos, QR signs and hosting —
          presented by the host and voice you choose, on your own tour page at yourname.propertypilot.app.
        </p>
        <div className="flex justify-center gap-2">
          <Button asChild className="h-12 px-6">
            <Link href="/signup">Create your account</Link>
          </Button>
          <Button asChild variant="outline" className="h-12 px-6">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        {PACKS.map((pack) => (
          <Card key={pack.tier}>
            <CardHeader>
              <CardTitle className="flex items-baseline justify-between">
                {pack.label}
                <span className="text-xl">
                  ${pack.priceDollars.toLocaleString()}
                  <span className="text-sm font-normal text-muted-foreground">
                    {pack.billing === "monthly" ? "/mo" : " one-time"}
                  </span>
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {pack.slots} listing{pack.slots === 1 ? "" : "s"} at a time · ${pack.perListingDollars} per listing ·
              unused listings are not refunded or carried over.
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="rounded-lg bg-muted p-4 text-sm">
        <p className="font-semibold">Add-ons, per listing</p>
        <p className="mt-1 text-muted-foreground">
          Voice AI +${VOICE_AI_PRICE_DOLLARS} — Carol answers buyer questions about the home. ·
          White Label +${WHITE_LABEL_PRICE_DOLLARS} — your logo instead of PropertyPilot's, or none.
          Standard tours carry the PropertyPilot logo (placement is your choice).
        </p>
      </section>
    </div>
  );
}
