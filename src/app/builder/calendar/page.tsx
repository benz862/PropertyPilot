import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentAccount } from "@/lib/builder/auth";
import { listingAddressLine } from "@/lib/builder/config";
import { listBookingsForAccount } from "@/lib/builder/calendar";
import { BookingsList, type BookingRow } from "@/components/builder/bookings-list";

export const metadata = { title: "Your calendar — PropertyPilot Tour Builder" };

/** The realtor's calendar view: upcoming showings with the listing,
    the buyer's details and the lead link; cancel/reschedule here. */
export default async function BuilderCalendarPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/builder/login");
  const bookings = await listBookingsForAccount(account.id);
  const rows: BookingRow[] = bookings.map((b) => ({
    id: b.id,
    submissionId: b.submission_id,
    address: b.listing ? listingAddressLine(b.listing) : `Tour #${b.submission_id}`,
    buyerName: `${b.buyer_first_name} ${b.buyer_last_name}`.trim(),
    buyerEmail: b.buyer_email,
    buyerPhone: b.buyer_phone,
    startsAt: b.starts_at,
    whenLabel: new Date(b.starts_at).toLocaleString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }),
    source: b.source,
    isSample: b.is_sample,
    leadId: b.lead_id,
    notifyRealtor: b.notify_realtor_status,
    notifyBuyer: b.notify_buyer_status,
  }));

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
      <div className="space-y-1">
        <Link href="/builder/dashboard" className="text-sm text-primary underline">
          ← Back to your tours
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Your calendar</h1>
        <p className="text-sm text-muted-foreground">
          Showings booked from your tour pages land on this calendar — yours
          alone. Change your hours any time in{" "}
          <Link href="/builder/settings" className="text-primary underline">
            calendar settings
          </Link>
          .
        </p>
      </div>
      <BookingsList initial={rows} />
    </div>
  );
}
