import Link from "next/link";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TourForm } from "@/components/builder/tour-form";
import { seatSubmitError } from "@/lib/builder/allocation";
import { getCurrentAccount } from "@/lib/builder/auth";
import { packByTier } from "@/lib/builder/config";
import { countActiveSubmissions, packOwner, slotUsage } from "@/lib/builder/service";

export const dynamic = "force-dynamic";

export default async function NewTourPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");

  const owner = await packOwner(account);
  const pack = packByTier(owner.pack_tier);
  if (!owner.pack_active || !pack) {
    return (
      <Card>
        <CardContent className="space-y-3 pt-6 text-center">
          <p className="font-semibold">You need an active pack to build a tour</p>
          <p className="text-sm text-muted-foreground">
            Pick a pack first — Single, Trio, Five, Team or Brokerage — and your slots open up here.
          </p>
          <Button asChild className="h-12">
            <Link href="/builder/orders">Choose a pack</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }
  // A seat builds only inside its own allocation — say so up front,
  // in the same words the server-side submission gate uses, rather
  // than letting the agent fill in the whole form first.
  if (account.parent_id) {
    const seatError = seatSubmitError({
      allocated: account.allocated_slots ?? 0,
      used: await countActiveSubmissions(account.id),
    });
    if (seatError) {
      return (
        <Card>
          <CardContent className="space-y-3 pt-6 text-center">
            <p className="font-semibold">No allocated slots left</p>
            <p className="text-sm text-muted-foreground">{seatError}</p>
            <Button asChild className="h-12">
              <Link href="/builder/dashboard">Back to My Tours</Link>
            </Button>
          </CardContent>
        </Card>
      );
    }
  }
  const usage = await slotUsage(owner);
  if (usage.remaining <= 0) {
    return (
      <Card>
        <CardContent className="space-y-3 pt-6 text-center">
          <p className="font-semibold">All {owner.pack_slots} of your {pack.label} slots are in use</p>
          <p className="text-sm text-muted-foreground">
            Mark a tour sold (or delete one) to free a slot, or buy another pack.
          </p>
          <div className="flex justify-center gap-2">
            <Button asChild variant="outline" className="h-12">
              <Link href="/builder/dashboard">My Tours</Link>
            </Button>
            <Button asChild className="h-12">
              <Link href="/builder/orders">Buy another pack</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-2xl font-bold">New tour</h1>
      <TourForm
        agentName={account.name}
        agentPhone={account.phone}
        packLabel={pack.label}
        subdomain={account.personal_subdomain}
      />
    </div>
  );
}
