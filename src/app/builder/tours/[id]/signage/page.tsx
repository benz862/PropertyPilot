import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";

import { getCurrentAccount } from "@/lib/builder/auth";
import { guestbookUrl, tourPageUrl } from "@/lib/builder/config";
import {
  type ListingInput,
  accountOwnsSubmission,
  getSubmission,
} from "@/lib/builder/service";

export const dynamic = "force-dynamic";

/**
 * Printable signage pack for a tour: a front-door sign (QR to the tour page),
 * one sign per room (QR to the same tour page), and the guestbook sign
 * (QR to the sign-in form, pre-filled with this address).
 * Print this page or save it as a PDF from the browser.
 */
export default async function SignagePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const account = await getCurrentAccount();
  if (!account) redirect("/builder/login");
  const { id } = await params;
  const submission = await getSubmission(Number(id));
  if (!submission || !(await accountOwnsSubmission(account, submission))) notFound();

  const listing = submission.packet.listing as ListingInput;
  const rooms = (submission.packet.rooms as { name: string }[]) ?? [];
  const tourUrl = tourPageUrl(account.personal_subdomain, listing.address);
  const gbUrl = guestbookUrl(listing);

  const [tourQr, guestbookQr] = await Promise.all([
    QRCode.toString(tourUrl, { type: "svg", margin: 1, width: 480 }),
    QRCode.toString(gbUrl, { type: "svg", margin: 1, width: 480 }),
  ]);

  const sign = (title: string, subtitle: string, qr: string, footer: string) => (
    <section className="flex min-h-[90vh] flex-col items-center justify-center gap-4 border-b py-10 text-center print:min-h-screen print:border-none">
      <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">PropertyPilot</p>
      <h2 className="max-w-md text-3xl font-bold">{title}</h2>
      <p className="max-w-md text-muted-foreground">{subtitle}</p>
      <div className="w-64 max-w-[70vw]" dangerouslySetInnerHTML={{ __html: qr }} />
      <p className="text-sm font-medium">{footer}</p>
    </section>
  );

  return (
    <div className="pb-10">
      <div className="rounded-lg bg-muted p-4 text-sm print:hidden">
        <p className="font-semibold">Your signage pack — print it or save as PDF</p>
        <p className="text-muted-foreground">
          Use your browser's Print → Save as PDF. One sign per page: front door, each room, and the guestbook.
          These are plain QR codes; the styled brand QR design (logo centre, orange-gold corners, blue rounded dots)
          is applied at final production.
        </p>
      </div>
      {sign(
        "Take the video tour",
        `${listing.address}, ${listing.city}, ${listing.state} ${listing.zip}`,
        tourQr,
        tourUrl.replace("https://", ""),
      )}
      {(submission.packet.voiceAi as { included?: boolean } | undefined)?.included &&
      (submission.property_code ?? (submission.packet.propertyCode as string | undefined)) ? (
        <p className="-mt-6 pb-10 text-center text-base font-medium print:pb-0">
          Ask Carol about this home: say the address, or house number{" "}
          {submission.property_code ?? (submission.packet.propertyCode as string)}
        </p>
      ) : null}
      {rooms.map((room) =>
        sign(
          `Watch: ${room.name}`,
          "Scan to watch this room's video tour",
          tourQr,
          tourUrl.replace("https://", ""),
        ),
      )}
      {sign(
        "Welcome — please sign in",
        "Scan the code with your phone. It takes about 20 seconds, and the listing agent can follow up with you about this home. Your details go to the listing agent for this property only.",
        guestbookQr,
        `${listing.address}, ${listing.city}, ${listing.state} ${listing.zip}`,
      )}
    </div>
  );
}
