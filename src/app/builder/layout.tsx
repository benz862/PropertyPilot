import Link from "next/link";

import { getCurrentAccount, isAdmin } from "@/lib/builder/auth";
import { SignOutButton } from "@/components/builder/tour-card-actions";

export const dynamic = "force-dynamic";

export default async function BuilderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const account = await getCurrentAccount();
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4">
      <header className="border-b py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/builder" className="text-lg font-bold">
          PropertyPilot <span className="text-muted-foreground">Tour Builder</span>
        </Link>
        {account ? (
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            <Link className="rounded-lg px-3 py-2 hover:bg-muted" href="/builder/dashboard">My Tours</Link>
            <Link className="rounded-lg px-3 py-2 hover:bg-muted" href="/builder/new">New tour</Link>
            <Link className="rounded-lg px-3 py-2 hover:bg-muted" href="/builder/leads">Leads</Link>
            <Link className="rounded-lg px-3 py-2 hover:bg-muted" href="/builder/calendar">Calendar</Link>
            <Link className="rounded-lg px-3 py-2 hover:bg-muted" href="/builder/orders">Orders</Link>
            {account.kind === "brokerage" ? (
              <Link className="rounded-lg px-3 py-2 hover:bg-muted" href="/builder/seats">Seats</Link>
            ) : null}
            <Link className="rounded-lg px-3 py-2 hover:bg-muted" href="/builder/settings">Settings</Link>
            {isAdmin(account) ? (
              <Link className="rounded-lg px-3 py-2 hover:bg-muted" href="/builder/admin">Admin</Link>
            ) : null}
            <SignOutButton />
          </nav>
        ) : (
          <nav className="flex items-center gap-1 text-sm">
            <Link className="rounded-lg px-3 py-2 hover:bg-muted" href="/login">Sign in</Link>
            <Link className="rounded-lg bg-primary px-3 py-2 font-medium text-primary-foreground" href="/signup">
              Get started
            </Link>
          </nav>
        )}
        </div>
      </header>
      <main className="flex-1 py-6">{children}</main>
      <footer className="border-t py-4 text-center text-xs text-muted-foreground">
        PropertyPilot · SkillBinder LLC
      </footer>
    </div>
  );
}
