import QRCode from "qrcode";

/**
 * PropertyPilot styled QR codes (Glenn's QR standard): PropertyPilot-blue
 * rounded data modules, orange-gold finder-pattern corners, and the brand
 * logo centred at 26% of the code's width on a white backing — Glenn's
 * approved size. (An earlier 22% note dated from the long-URL era;
 * decode tests on Jan 2, 2027 with the short links — and the long
 * guestbook URL — pass at 26% at full, half and quarter scale.)
 * Error correction level H throughout.
 *
 * Mirrors the decode-tested Python generator used for the demo signage
 * pack (styled_qr.py): dots are circles of r=0.44 modules in #0E559E;
 * finders are rounded rects in #E89400 (outer rx 0.35 module, white ring
 * inset 1 module, gold core inset 2 modules).
 */

const BLUE = "#0E559E";
const GOLD = "#E89400";
const QUIET_ZONE = 2; // modules, same as the reference generator

/** The logo patch width as a fraction of the total QR width. */
export const QR_LOGO_FRACTION = 0.26;

/**
 * The PropertyPilot mark's crop box inside public/pp-logo.png
 * (1013 × 929): x 153 → 903, y 0 → 743 (the mark above the wordmark,
 * transparent border trimmed — measured from the asset).
 */
const PP_MARK_VIEWBOX = "153 0 750 743";
const PP_MARK_ASPECT = 750 / 743; // width / height
const PP_LOGO_WIDTH = 1013;
const PP_LOGO_HEIGHT = 929;

export type QrCentreLogo =
  | { kind: "propertypilot" }
  | { kind: "image"; href: string }
  | { kind: "none" };

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Render `text` as a styled QR SVG string (square viewBox, scales to its
 * container). The centre logo follows the caller's branding state:
 * the PropertyPilot mark, a member's own logo (white-label), or a clean
 * centre when the tour's branding choice was "no logo".
 */
export function styledQrSvg(text: string, logo: QrCentreLogo): string {
  const qr = QRCode.create(text, { errorCorrectionLevel: "H" });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const total = size + QUIET_ZONE * 2;

  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) ||
    (x >= size - 7 && y < 7) ||
    (x < 7 && y >= size - 7);

  let dots = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!data[y * size + x] || inFinder(x, y)) continue;
      dots += `<circle cx="${x + QUIET_ZONE + 0.5}" cy="${y + QUIET_ZONE + 0.5}" r="0.44" fill="${BLUE}"/>`;
    }
  }

  const finder = (fx: number, fy: number) => {
    const x = fx + QUIET_ZONE;
    const y = fy + QUIET_ZONE;
    return (
      `<rect x="${x}" y="${y}" width="7" height="7" rx="0.35" fill="${GOLD}"/>` +
      `<rect x="${x + 1}" y="${y + 1}" width="5" height="5" rx="0.25" fill="#ffffff"/>` +
      `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.2" fill="${GOLD}"/>`
    );
  };

  let centre = "";
  if (logo.kind !== "none") {
    const patchW = QR_LOGO_FRACTION * total;
    const patchH =
      logo.kind === "propertypilot" ? patchW / PP_MARK_ASPECT : patchW;
    const cx = total / 2;
    const cy = total / 2;
    const inner =
      logo.kind === "propertypilot"
        ? `<svg x="${round(cx - patchW / 2)}" y="${round(cy - patchH / 2)}" width="${round(patchW)}" height="${round(patchH)}" viewBox="${PP_MARK_VIEWBOX}" preserveAspectRatio="xMidYMid meet"><image href="/pp-logo.png" width="${PP_LOGO_WIDTH}" height="${PP_LOGO_HEIGHT}"/></svg>`
        : `<svg x="${round(cx - patchW / 2)}" y="${round(cy - patchH / 2)}" width="${round(patchW)}" height="${round(patchH)}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet"><image href="${escapeAttr(logo.href)}" width="100" height="100" preserveAspectRatio="xMidYMid meet"/></svg>`;
    centre =
      `<rect x="${round(cx - patchW / 2 - 0.5)}" y="${round(cy - patchH / 2 - 0.5)}" width="${round(patchW + 1)}" height="${round(patchH + 1)}" rx="1" fill="#ffffff" stroke="${GOLD}" stroke-width="0.125"/>` +
      inner;
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" role="img" aria-label="QR code">` +
    `<rect width="${total}" height="${total}" fill="#ffffff"/>` +
    dots +
    finder(0, 0) +
    finder(size - 7, 0) +
    finder(0, size - 7) +
    centre +
    `</svg>`
  );
}
