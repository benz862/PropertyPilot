import { notFound, redirect } from "next/navigation";

import { PrintButton } from "@/components/builder/print-button";
import {
  SignagePack,
  type SignageData,
} from "@/components/builder/signage-pack";
import { getCurrentAccount } from "@/lib/builder/auth";
import {
  guestbookUrl,
  listingAddressLine,
  propertyCodeFromAddress,
  tourPageUrl,
} from "@/lib/builder/config";
import { CAROL_PHONE_DISPLAY } from "@/lib/builder/member-pages";
import {
  type ListingInput,
  accountOwnsSubmission,
  getSubmission,
} from "@/lib/builder/service";
import {
  shortLinkByCode,
  shortLinkRoomSlugForName,
} from "@/data/short-links";

export const dynamic = "force-dynamic";

const SITE = "https://propertypilot.app";

/**
 * The printable signage pack for a tour — styled brand QR codes
 * throughout (blue rounded modules, orange-gold corners, logo centre at
 * the decode-tested 22%): front-door sign, one full-page sign per room
 * with its photo, the guestbook sign, and tent-card sheets (two tents
 * per letter sheet, one per room). QRs encode the short links
 * (/t/<code>, /t/<code>/<room>, /g/<code>) whenever the registry knows
 * the tour's property code, and the long destinations otherwise.
 * Branding and the Ask Carol lines follow the tour's own state — see
 * signage-pack.tsx for the rules.
 */
export default async function SignagePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  const { id } = await params;
  const submission = await getSubmission(Number(id));
  if (!submission || !(await accountOwnsSubmission(account, submission)))
    notFound();

  const packet = submission.packet;
  const listing = packet.listing as ListingInput;
  const rooms = (packet.rooms as { name: string }[]) ?? [];
  const media = (packet.media as {
    welcomePhotoUrl?: string;
    roomPhotoUrls?: string[];
    logoUrl?: string;
  } | undefined) ?? {};
  const host = (packet.host as {
    displayName?: string | null;
    avatarName?: string;
    presetName?: string | null;
  } | undefined) ?? {};
  const branding = (packet.branding as { mode?: string } | undefined) ?? {};
  const logo = (packet.logo as { placement?: string } | undefined) ?? {};
  const voiceAi = Boolean(
    (packet.voiceAi as { included?: boolean } | undefined)?.included,
  );

  const code =
    submission.property_code ??
    (packet.propertyCode as string | undefined) ??
    propertyCodeFromAddress(listing.address) ??
    "";
  const registry = shortLinkByCode(code);
  const tourUrl = registry
    ? `${SITE}/t/${code}`
    : tourPageUrl(account.personal_subdomain, listing.address);
  const gbUrl = registry ? `${SITE}/g/${code}` : guestbookUrl(listing);

  const whiteLabel = branding.mode === "white-label";
  const ownLogo =
    whiteLabel && logo.placement === "own" && media.logoUrl
      ? media.logoUrl
      : null;
  const headerLogo: SignageData["headerLogo"] = !whiteLabel
    ? { kind: "propertypilot" }
    : ownLogo
      ? { kind: "image", href: ownLogo }
      : { kind: "text", text: account.brokerage || account.name };
  const qrLogo: SignageData["qrLogo"] = !whiteLabel
    ? { kind: "propertypilot" }
    : ownLogo
      ? { kind: "image", href: ownLogo }
      : { kind: "none" };

  const facts: string[] = [];
  if (listing.price)
    facts.push(`$${Math.round(listing.price).toLocaleString("en-US")}`);
  if (listing.beds) facts.push(`${listing.beds} bed`);
  if (listing.baths) facts.push(`${listing.baths} bath`);
  if (listing.pool)
    facts.push(
      listing.pool.toLowerCase().includes("saltwater")
        ? "saltwater pool"
        : "pool",
    );

  const data: SignageData = {
    headerLogo,
    qrLogo,
    whiteLabel,
    brokerage: account.brokerage ?? "",
    addressLine: `${listing.address}, ${listing.city}`,
    fullAddress: listingAddressLine(listing),
    factsLine: facts.join("  ·  "),
    hostName: host.displayName || host.avatarName || host.presetName || "",
    welcomePhotoUrl: media.welcomePhotoUrl ?? "",
    rooms: rooms.map((room, index) => {
      const slug = registry
        ? shortLinkRoomSlugForName(registry, room.name)
        : undefined;
      return {
        name: room.name,
        photoUrl: media.roomPhotoUrls?.[index] ?? "",
        url: slug ? `${SITE}/t/${code}/${slug}` : tourUrl,
      };
    }),
    tourUrl,
    guestbookUrl: gbUrl,
    voiceAi,
    carolPhone: CAROL_PHONE_DISPLAY,
    houseNumber: code,
  };

  return (
    <div className="pb-10">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div className="max-w-2xl rounded-lg bg-muted p-4 text-sm">
          <p className="font-semibold">
            Your signage pack — print it or save as PDF
          </p>
          <p className="mt-1 text-muted-foreground">
            One letter page each: the front-door sign, a full-page sign for
            every room with its photo, the guestbook sign, a three-photo
            tent-card instruction page (print, cut, fold), then tent-card
            sheets (two tents of the same room per sheet, one sheet per
            room, plus a guestbook sheet — cut on the centre line, fold each
            half into a standing tent). Every code is a styled PropertyPilot
            QR pointing at this tour&apos;s short links
            {registry ? (
              <>
                {" "}
                — {SITE.replace("https://", "")}/t/{code} for the tour, /g/
                {code} for the guestbook
              </>
            ) : (
              ""
            )}
            . Print at 100%.
          </p>
        </div>
        <PrintButton />
      </div>
      <SignagePack data={data} />
    </div>
  );
}
