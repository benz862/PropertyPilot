import Link from "next/link";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordForm, ProfileForm } from "@/components/builder/account-settings";
import { CalendarSettings } from "@/components/builder/calendar-settings";
import { getCurrentAccount } from "@/lib/builder/auth";
import { packByTier } from "@/lib/builder/config";
import { ensureCalendar } from "@/lib/builder/calendar";
import { listMyOrders, packOwner } from "@/lib/builder/service";

export const metadata = { title: "Account & settings — PropertyPilot Tour Builder" };
export const dynamic = "force-dynamic";

/**
 * The member's one Account & Settings area: profile, password,
 * billing summary (full history and pack upgrades live on Orders),
 * their properties, and calendar + notification settings.
 */
export default async function BuilderSettingsPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  const calendar = await ensureCalendar(account.id);
  const owner = await packOwner(account);
  const orders = await listMyOrders(account).catch(() => []);
  const pack = packByTier(owner.pack_tier);
  const activatingOrder = [...orders]
    .reverse()
    .find((o) => o.status === "paid" && o.tier === owner.pack_tier);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pb-10">
      <div className="space-y-1">
        <Link href="/builder/dashboard" className="text-sm text-primary underline">
          ← Back to your tours
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Account &amp; settings</h1>
        <p className="text-sm text-muted-foreground">
          Your profile, password, billing and the controls for your properties — all in one place.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
        <CardContent>
          <ProfileForm
            name={account.name}
            brokerage={account.brokerage}
            phone={account.phone}
            subdomain={account.personal_subdomain}
            email={account.email}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Password</CardTitle></CardHeader>
        <CardContent>
          <PasswordForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Your pack &amp; billing</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {owner.pack_active && pack ? (
            <>
              <p>
                <strong>{pack.label}</strong> · {owner.pack_slots} slots ·{" "}
                {pack.billing === "monthly" ? "monthly" : "one-time"} ·{" "}
                <span className="font-medium">active</span>
                {activatingOrder?.paid_at
                  ? ` since ${new Date(activatingOrder.paid_at).toLocaleDateString("en-US", {
                      month: "short", day: "numeric", year: "numeric",
                    })}`
                  : ""}
              </p>
              <p className="text-muted-foreground">
                {orders.length} order{orders.length === 1 ? "" : "s"} on your account. Your full order
                history, payment statuses and pack upgrades are on the Orders page.
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">
              No active pack yet. Your order history and pack choices are on the Orders page.
            </p>
          )}
          <Button asChild variant="outline" className="h-11">
            <Link href="/builder/orders">Orders &amp; billing →</Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Your properties</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            Every tour you&apos;ve built lives on My Tours — edit its facts while it&apos;s submitted,
            mark it sold, bring it back to active, or delete it, right from its card.
          </p>
          <Button asChild variant="outline" className="h-11">
            <Link href="/builder/dashboard">Go to My Tours →</Link>
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-2">
        <h2 className="text-lg font-bold">Calendar &amp; notifications</h2>
        <CalendarSettings initial={calendar} />
      </div>
    </div>
  );
}
