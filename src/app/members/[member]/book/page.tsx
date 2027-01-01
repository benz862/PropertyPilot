import { notFound } from "next/navigation";

import { listingAddressLine } from "@/lib/builder/config";
import { builderDb, type BuilderSubmission } from "@/lib/builder/db";
import type { ListingInput } from "@/lib/builder/service";
import { BookingPicker } from "@/components/builder/booking-picker";

/**
 * The public showing-booking page for one member's tour:
 * /members/<name>/book?tour=<slug> (rewritten from
 * <name>.propertypilot.app/book?tour=<slug>). It books onto THAT
 * listing realtor's own calendar — never a shared one.
 */
export const dynamic = "force-dynamic";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function matchesTour(listing: ListingInput, tour: string): boolean {
  const full = slugify(listing.address);
  const streetOnly = slugify(listing.address.replace(/^\d+\s+/, ""));
  return tour === full || tour === streetOnly;
}

export default async function MemberBookPage({
  params,
  searchParams,
}: {
  params: Promise<{ member: string }>;
  searchParams: Promise<{ tour?: string; submission?: string }>;
}) {
  const { member } = await params;
  const { tour, submission: submissionParam } = await searchParams;
  const db = builderDb();
  const { data: accountRow } = await db
    .from("builder_accounts")
    .select("id, name, personal_subdomain")
    .eq("personal_subdomain", member)
    .maybeSingle();
  if (!accountRow) notFound();
  const account = accountRow as { id: number; name: string; personal_subdomain: string };

  const { data: submissionRows } = await db
    .from("builder_submissions")
    .select("*")
    .eq("account_id", account.id)
    .order("created_at", { ascending: false });
  const submissions = (submissionRows ?? []) as BuilderSubmission[];

  let submission: BuilderSubmission | null = null;
  if (submissionParam) {
    submission = submissions.find((s) => s.id === Number(submissionParam)) ?? null;
  }
  if (!submission && tour) {
    submission =
      submissions.find((s) => matchesTour(s.packet.listing as ListingInput, tour)) ?? null;
  }
  if (!submission && submissions.length === 1) {
    submission = submissions[0] ?? null;
  }

  const firstAgent = submissions[0]?.packet.agent as
    | { name: string; phone: string; brokerage: string }
    | undefined;

  return (
    <div className="min-h-screen bg-secondary">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <p className="text-lg font-bold tracking-tight">
            Property<span className="text-accent">Pilot</span>
          </p>
          <p className="text-sm text-muted-foreground">Book a private showing</p>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        {submission ? (
          <>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight">
                {listingAddressLine(submission.packet.listing as ListingInput)}
              </h1>
              <p className="text-muted-foreground">
                {(submission.packet.listing as ListingInput).headline}
              </p>
            </div>
            <BookingPicker
              submissionId={submission.id}
              agentName={
                (submission.packet.agent as { name: string }).name || account.name
              }
              agentPhone={(submission.packet.agent as { phone: string }).phone || ""}
            />
          </>
        ) : (
          <div className="rounded-xl border bg-background p-6 text-center">
            <h1 className="text-xl font-bold">Online booking isn&apos;t set up for this tour yet</h1>
            <p className="pt-2 text-sm text-muted-foreground">
              {firstAgent
                ? `Call or text ${firstAgent.name} at ${firstAgent.phone} to arrange your showing.`
                : "Call the listing agent to arrange your showing."}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
