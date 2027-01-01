import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentAccount } from "@/lib/builder/auth";
import { ensureCalendar } from "@/lib/builder/calendar";
import { CalendarSettings } from "@/components/builder/calendar-settings";

export const metadata = { title: "Calendar settings — PropertyPilot Tour Builder" };

export default async function BuilderSettingsPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/builder/login");
  const calendar = await ensureCalendar(account.id);
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
      <div className="space-y-1">
        <Link href="/builder/dashboard" className="text-sm text-primary underline">
          ← Back to your tours
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      </div>
      <CalendarSettings initial={calendar} />
    </div>
  );
}
