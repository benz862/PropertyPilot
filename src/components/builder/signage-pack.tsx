import {
  INSTRUCTION_PHOTO_CUT,
  INSTRUCTION_PHOTO_FOLD,
  INSTRUCTION_PHOTO_PRINT,
} from "@/lib/builder/signage-instruction-photos";
import { styledQrSvg, type QrCentreLogo } from "@/lib/builder/styled-qr";

/**
 * The printable signage pack for one tour, matching the approved demo
 * pack's design (cream stock, PropertyPilot header, gold rules, styled
 * QR codes): a front-door sign, one FULL-PAGE sign per room with the
 * room's photo, the guestbook sign, and tent-card sheets (two tents per
 * letter sheet, one per room, panels head-to-head for the fold).
 *
 * State-driven rules (Glenn, Jan 2 2027):
 * - QR centre logo follows the tour's branding: standard → PropertyPilot
 *   mark; white-label with own logo → the member's logo (and their
 *   branding on the signs); white-label "no logo" → clean QR centre.
 * - "Ask Carol" lines exist ONLY when the tour has the Voice AI add-on,
 *   and then they carry the voice-agent number. No Voice AI → no Carol
 *   line anywhere; the signs carry only the tour invitation.
 * - A deliberate clear gap sits between the text lines and the QR box on
 *   every sign.
 * - Tent sheets carry signage only: cut/fold guides are plain unlabelled
 *   hairlines — no text, no crop marks.
 */

export interface SignageRoom {
  name: string;
  photoUrl: string;
  url: string;
}

export interface SignageData {
  /** Header branding: the PP logo, the member's own logo, or their name. */
  headerLogo:
    | { kind: "propertypilot" }
    | { kind: "image"; href: string }
    | { kind: "text"; text: string };
  qrLogo: QrCentreLogo;
  /** True when the signs carry the member's branding (white-label). */
  whiteLabel: boolean;
  brokerage: string;
  /** "14108 Cypress Palm Court, Fort Myers" */
  addressLine: string;
  /** "14108 Cypress Palm Court, Fort Myers, FL 33919" */
  fullAddress: string;
  /** "$749,900 · 4 bed · 3 bath · saltwater pool" */
  factsLine: string;
  /** The video host's performing name; "" when unknown. */
  hostName: string;
  welcomePhotoUrl: string;
  rooms: SignageRoom[];
  tourUrl: string;
  guestbookUrl: string;
  voiceAi: boolean;
  carolPhone: string;
  houseNumber: string;
}

const NAVY = "#04294F";
const GOLD = "#F5A800";
const CREAM = "#FFFEF7";
const GREY = "#59616B";
const PALE = "#FFE8B8";

const GUESTBOOK_NOTICE =
  "How your information is used:  Your details go to the listing agent for this home " +
  "so they can follow up about this property, send you the brochure and showing " +
  "information you ask for, and keep a record of today's visit. PropertyPilot provides " +
  "this sign-in system. Your information is never sold. If you give a mobile number, " +
  "you may receive texts about this home; message frequency varies, message and data " +
  "rates may apply, reply STOP to end, HELP for help.";

function Qr({ svg, className }: { svg: string; className: string }) {
  return (
    <div
      className={`${className} [&_svg]:block [&_svg]:h-auto [&_svg]:w-full`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

function QrBox({ svg, qrClass }: { svg: string; qrClass: string }) {
  return (
    <div
      className="mx-auto w-fit bg-white p-[10pt]"
      style={{ border: `3pt solid ${GOLD}` }}
    >
      <Qr svg={svg} className={qrClass} />
    </div>
  );
}

function SignHeader({ data }: { data: SignageData }) {
  return (
    <div>
      {data.headerLogo.kind === "propertypilot" ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src="/pp-logo.png"
          alt="PropertyPilot"
          className="mx-auto h-[0.78in] w-auto object-contain"
        />
      ) : data.headerLogo.kind === "image" ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={data.headerLogo.href}
          alt={data.brokerage}
          className="mx-auto h-[0.78in] w-auto max-w-[3.2in] object-contain"
        />
      ) : (
        <p
          className="font-serif text-[22pt] font-semibold"
          style={{ color: NAVY }}
        >
          {data.headerLogo.text}
        </p>
      )}
      <div className="mt-[0.12in] h-[3pt]" style={{ background: GOLD }} />
    </div>
  );
}

function SignShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <section
      className="relative mx-auto mb-8 flex h-[11in] w-[8.5in] max-w-full flex-col overflow-hidden px-[0.55in] py-[0.42in] text-center shadow-md print:mb-0 print:shadow-none"
      style={{ background: CREAM, pageBreakAfter: "always" }}
    >
      {children}
    </section>
  );
}

function CarolFooter({
  data,
  variant,
}: {
  data: SignageData;
  variant: "front" | "room";
}) {
  if (!data.voiceAi) {
    return (
      <p className="text-[11.5pt]" style={{ color: GREY }}>
        {data.tourUrl.replace("https://", "")}
      </p>
    );
  }
  if (variant === "front") {
    return (
      <>
        <p className="text-[12.5pt] font-bold" style={{ color: NAVY }}>
          Questions? Talk to Carol: {data.carolPhone}
        </p>
        <p className="mt-[0.05in] text-[11.5pt]" style={{ color: GREY }}>
          Say the address, or house number {data.houseNumber}.
        </p>
      </>
    );
  }
  return (
    <p className="text-[11.5pt]" style={{ color: GREY }}>
      Questions? Talk to Carol: {data.carolPhone} — say {data.houseNumber}.
    </p>
  );
}

interface TentSpec {
  title: string;
  sub: string;
  qrSvg: string;
}

function TentPanel({
  tent,
  data,
  rotated,
  top,
}: {
  tent: TentSpec;
  data: SignageData;
  rotated: boolean;
  top: string;
}) {
  return (
    <div
      className="absolute inset-x-0 h-[2.75in] overflow-hidden"
      style={{ top }}
    >
      <div
        className="flex h-full items-center justify-center gap-[0.3in] px-[0.7in]"
        style={rotated ? { transform: "rotate(180deg)" } : undefined}
      >
        <div
          className="shrink-0 bg-white p-[5pt]"
          style={{ border: `2pt solid ${GOLD}` }}
        >
          <Qr svg={tent.qrSvg} className="w-[1.42in]" />
        </div>
        <div className="text-left">
          <p
            className="font-serif text-[17pt] leading-tight font-semibold"
            style={{ color: NAVY }}
          >
            {tent.title}
          </p>
          <p className="mt-[0.05in] text-[10.5pt]" style={{ color: GREY }}>
            {tent.sub}
          </p>
          <p className="mt-[0.05in] text-[9.5pt]" style={{ color: GREY }}>
            {data.addressLine}
          </p>
          {data.voiceAi ? (
            <p className="mt-[0.03in] text-[9.5pt]" style={{ color: GREY }}>
              Talk to Carol: {data.carolPhone} — say {data.houseNumber}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TentSheet({
  tents,
  data,
}: {
  tents: [TentSpec, TentSpec];
  data: SignageData;
}) {
  return (
    <section
      className="relative mx-auto mb-8 h-[11in] w-[8.5in] max-w-full overflow-hidden shadow-md print:mb-0 print:shadow-none"
      style={{ background: CREAM, pageBreakAfter: "always" }}
    >
      {/* Plain unlabelled hairlines: fold lines at each tent's centre,
          the cut line at the sheet's centre split. Nothing else. */}
      <div className="absolute inset-x-0 top-[2.75in] border-t border-[#C9CDD2]" />
      <div className="absolute inset-x-0 top-[5.5in] border-t border-[#C9CDD2]" />
      <div className="absolute inset-x-0 top-[8.25in] border-t border-[#C9CDD2]" />
      <TentPanel tent={tents[0]} data={data} rotated top="0in" />
      <TentPanel tent={tents[0]} data={data} rotated={false} top="2.75in" />
      <TentPanel tent={tents[1]} data={data} rotated top="5.5in" />
      <TentPanel tent={tents[1]} data={data} rotated={false} top="8.25in" />
    </section>
  );
}

/**
 * The tent-card instruction page — sits immediately before the tent
 * sheets. Three photo frames only (Print · Cut · Fold), per Glenn's
 * Jan 2 ruling; the fourth photo (the countertop shot) is dropped
 * permanently and appears nowhere in the pack.
 */
function TentInstructions({ data }: { data: SignageData }) {
  const frames = [
    { photo: INSTRUCTION_PHOTO_PRINT, label: "1 — Print" },
    { photo: INSTRUCTION_PHOTO_CUT, label: "2 — Cut" },
    { photo: INSTRUCTION_PHOTO_FOLD, label: "3 — Fold" },
  ];
  return (
    <SignShell>
      <SignHeader data={data} />
      <h2
        className="mt-[0.35in] font-serif text-[26pt] leading-tight font-semibold"
        style={{ color: NAVY }}
      >
        Tent cards in three steps
      </h2>
      <p className="mt-[0.1in] text-[13pt]" style={{ color: GREY }}>
        Each tent sheet prints two tents of one room — cut the sheet in
        half, then fold each half into a standing tent.
      </p>
      {frames.map((frame) => (
        <div key={frame.label} className="mt-[0.22in]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={frame.photo}
            alt={frame.label}
            className="h-[2.28in] w-full object-cover"
            style={{ border: `3pt solid ${GOLD}` }}
          />
          <p
            className="mt-[0.08in] text-left text-[13pt] font-bold"
            style={{ color: NAVY }}
          >
            {frame.label}
          </p>
        </div>
      ))}
    </SignShell>
  );
}

export function SignagePack({ data }: { data: SignageData }) {
  const frontQr = styledQrSvg(data.tourUrl, data.qrLogo);
  const guestbookQr = styledQrSvg(data.guestbookUrl, data.qrLogo);
  const roomQrs = data.rooms.map((room) => styledQrSvg(room.url, data.qrLogo));

  const roomTents: TentSpec[] = data.rooms.map((room, index) => ({
    title: room.name,
    sub: "Scan to watch this room's video tour",
    qrSvg: roomQrs[index] ?? "",
  }));
  const guestbookTent: TentSpec = {
    title: "Sign the guestbook",
    sub: "Scan to sign in — it takes about 20 seconds",
    qrSvg: guestbookQr,
  };
  // Glenn's pairing rule (Jan 2, 2027): SAME room per sheet — each tent
  // sheet carries two tents of one room (one sheet per room), plus one
  // guestbook sheet with two guestbook tents. Every tent carries its
  // subject on BOTH faces, so it works from either side of a counter.
  const tentSheets: [TentSpec, TentSpec][] = [
    ...roomTents.map(
      (tent): [TentSpec, TentSpec] => [tent, tent] as [TentSpec, TentSpec],
    ),
    [guestbookTent, guestbookTent] as [TentSpec, TentSpec],
  ];

  return (
    <div className="signage-pack">
      <style>{`
        @page { size: Letter; margin: 0; }
        @media print {
          header, nav { display: none !important; }
          .signage-pack { position: absolute; inset: 0 auto auto 0; }
        }
      `}</style>

      {/* Front door */}
      <SignShell>
        <SignHeader data={data} />
        {data.welcomePhotoUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={data.welcomePhotoUrl}
            alt={data.addressLine}
            className="mt-[0.3in] h-[2.35in] w-full object-cover"
            style={{ border: `3pt solid ${GOLD}` }}
          />
        ) : null}
        <h2
          className="mt-[0.28in] font-serif text-[33pt] leading-none font-semibold"
          style={{ color: NAVY }}
        >
          Take the video tour
        </h2>
        <div
          className="mt-[0.14in] space-y-[0.05in] text-[14pt]"
          style={{ color: GREY }}
        >
          <p>{data.addressLine}</p>
          {data.factsLine ? <p>{data.factsLine}</p> : null}
          <p>
            {data.hostName
              ? `Scan to walk every room with ${data.hostName}, your video host.`
              : "Scan to walk every room of this home."}
          </p>
        </div>
        <div className="mt-[0.5in]">
          <QrBox svg={frontQr} qrClass="w-[3.15in]" />
        </div>
        <div className="mt-[0.28in]">
          <CarolFooter data={data} variant="front" />
        </div>
      </SignShell>

      {/* One full-page sign per room, with the room's photo */}
      {data.rooms.map((room, index) => (
        <SignShell key={room.name}>
          <SignHeader data={data} />
          {room.photoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={room.photoUrl}
              alt={room.name}
              className="mt-[0.3in] h-[2.35in] w-full object-cover"
              style={{ border: `3pt solid ${GOLD}` }}
            />
          ) : null}
          <h2
            className="mt-[0.28in] font-serif text-[33pt] leading-none font-semibold"
            style={{ color: NAVY }}
          >
            Watch: {room.name}
          </h2>
          <div
            className="mt-[0.14in] space-y-[0.05in] text-[14pt]"
            style={{ color: GREY }}
          >
            <p>Scan to watch this room&apos;s video tour,</p>
            <p>then keep walking — every room has one.</p>
          </div>
          <div className="mt-[0.5in]">
            <QrBox svg={roomQrs[index] ?? ""} qrClass="w-[3.15in]" />
          </div>
          <div className="mt-[0.28in]">
            <p className="text-[12.5pt] font-bold" style={{ color: NAVY }}>
              {data.addressLine}
            </p>
            <div className="mt-[0.05in]">
              <CarolFooter data={data} variant="room" />
            </div>
          </div>
        </SignShell>
      ))}

      {/* Guestbook */}
      <SignShell>
        <SignHeader data={data} />
        <h2
          className="mt-[0.45in] font-serif text-[34pt] leading-none font-semibold"
          style={{ color: NAVY }}
        >
          Welcome — please sign in
        </h2>
        <div
          className="mt-[0.2in] space-y-[0.05in] text-[13.5pt]"
          style={{ color: GREY }}
        >
          <p>Scan the code with your phone. It takes about 20 seconds,</p>
          <p>and the listing agent can follow up with the brochure</p>
          <p>and details about this home.</p>
        </div>
        <div className="mt-[0.5in]">
          <QrBox svg={guestbookQr} qrClass="w-[3.4in]" />
        </div>
        <p
          className="mt-[0.3in] text-[12pt] font-semibold"
          style={{ color: GREY }}
        >
          You&apos;re signing in for:
        </p>
        <p
          className="mt-[0.04in] text-[15pt] font-bold"
          style={{ color: NAVY }}
        >
          {data.fullAddress}
        </p>
        <div
          className="mt-[0.28in] px-[0.3in] py-[0.2in] text-left text-[10.5pt] leading-[1.35]"
          style={{ background: PALE, color: NAVY }}
        >
          {GUESTBOOK_NOTICE}
        </div>
        <div className="mt-auto pt-[0.25in]">
          <p className="text-[11pt] font-bold" style={{ color: NAVY }}>
            {data.whiteLabel
              ? data.brokerage
              : "Powered by PropertyPilot  ·  propertypilot.app"}
          </p>
          {data.voiceAi ? (
            <p className="mt-[0.05in] text-[10.5pt]" style={{ color: GREY }}>
              Questions about the home? Talk to Carol: {data.carolPhone} —
              say {data.houseNumber}.
            </p>
          ) : null}
        </div>
      </SignShell>

      {/* Tent-card instruction page (Print · Cut · Fold photos only),
          immediately before the tent sheets */}
      <TentInstructions data={data} />

      {/* Tent-card sheets: two tents per letter sheet, one per room */}
      {tentSheets.map((sheet, index) => (
        <TentSheet key={index} tents={sheet} data={data} />
      ))}
    </div>
  );
}
