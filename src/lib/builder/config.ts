/**
 * PropertyPilot Tour Builder — shared configuration.
 * Mirrors the Muse Space "propertypilot-tour-builder" exactly:
 * packs, Stripe price IDs, preset hosts/voices, add-on pricing and rules.
 */

export interface Pack {
  tier: string;
  label: string;
  slots: number;
  priceDollars: number;
  perListingDollars: number;
  billing: "one_time" | "monthly";
  stripePriceId: string;
}

export const PACKS: Pack[] = [
  {
    tier: "single",
    label: "Single",
    slots: 1,
    priceDollars: 145,
    perListingDollars: 145,
    billing: "one_time",
    stripePriceId: "price_1UpXGRDzwkYa5R1FX27XuPKJ",
  },
  {
    tier: "trio",
    label: "Trio",
    slots: 3,
    priceDollars: 405,
    perListingDollars: 135,
    billing: "monthly",
    stripePriceId: "price_1UpXGTDzwkYa5R1FXJkqxXZY",
  },
  {
    tier: "five",
    label: "Five Pack",
    slots: 5,
    priceDollars: 650,
    perListingDollars: 130,
    billing: "monthly",
    stripePriceId: "price_1UpXGWDzwkYa5R1FdcSxS1iA",
  },
  {
    tier: "team",
    label: "Team",
    slots: 10,
    priceDollars: 1250,
    perListingDollars: 125,
    billing: "monthly",
    stripePriceId: "price_1UpXGYDzwkYa5R1FZLNJYZcA",
  },
  {
    tier: "brokerage",
    label: "Brokerage",
    slots: 25,
    priceDollars: 2875,
    perListingDollars: 115,
    billing: "monthly",
    stripePriceId: "price_1UpXGbDzwkYa5R1Fqrp3Xla4",
  },
];

export function packByTier(tier: string | null | undefined): Pack | null {
  if (!tier) return null;
  return PACKS.find((p) => p.tier === tier) ?? null;
}

export const VOICE_AI_PRICE_DOLLARS = 129;
export const VOICE_AI_INCLUDED_MINUTES = 60;
export const WHITE_LABEL_PRICE_DOLLARS = 99;
/** Flat per-tour base used in the packet pricing block (same as the Space). */
export const TOUR_BASE_DOLLARS = 145;

export interface PresetHost {
  id: string;
  name: string;
  blurb: string;
}

export const HOSTS: PresetHost[] = [
  { id: "maya", name: "Maya", blurb: "Warm, polished, confident" },
  { id: "daniel", name: "Daniel", blurb: "Steady, friendly, assured" },
  { id: "sofia", name: "Sofia", blurb: "Bright, elegant, welcoming" },
  { id: "robert", name: "Robert", blurb: "Calm, seasoned, trustworthy" },
  { id: "priya", name: "Priya", blurb: "Crisp, warm, professional" },
  { id: "arjun", name: "Arjun", blurb: "Energetic, clear, upbeat" },
  { id: "jasmine", name: "Jasmine", blurb: "Relaxed, personable, natural" },
  { id: "marcus", name: "Marcus", blurb: "Confident, smooth, engaging" },
  { id: "mei-lin", name: "Mei-Lin", blurb: "Gentle, precise, gracious" },
  { id: "kenji", name: "Kenji", blurb: "Composed, clear, courteous" },
];

export interface PresetVoice {
  id: string;
  name: string;
}

export const VOICES: PresetVoice[] = [
  { id: "warm-female", name: "Warm & Friendly — Female" },
  { id: "confident-male", name: "Confident & Polished — Male" },
  { id: "bright-female", name: "Bright & Energetic — Female" },
  { id: "calm-male", name: "Calm & Authoritative — Male" },
];

export const OUTFIT_PRESETS: { id: string; label: string }[] = [
  { id: "as-pictured", label: "As pictured on the host" },
  { id: "navy-suit", label: "Navy suit, white shirt" },
  { id: "black-blazer", label: "Black blazer & blouse" },
  { id: "smart-casual", label: "Smart casual — polo & chinos" },
  { id: "summer-dress", label: "Summer dress" },
  { id: "branded-polo", label: "Branded polo (best for a chest logo)" },
  { id: "custom", label: "Describe my own outfit…" },
];

export const LOGO_PLACEMENTS: { id: string; label: string }[] = [
  { id: "chest-left", label: "On the host — left chest" },
  { id: "chest-right", label: "On the host — right chest" },
  { id: "intro-card", label: "Intro card — top left" },
  { id: "intro-card-center", label: "Intro card — centered" },
  { id: "outro-card", label: "Outro card — top left" },
  { id: "outro-card-center", label: "Outro card — centered" },
  { id: "corner-watermark", label: "Corner watermark on every video" },
  { id: "intro-outro", label: "Intro and outro cards" },
  { id: "none", label: "No logo shown" },
];

/** Placements offered on standard (non-white-label) tours: everything except "none". */
export const STANDARD_LOGO_PLACEMENTS = LOGO_PLACEMENTS.filter((p) => p.id !== "none");

export const CTA_CHOICES: { id: string; label: string }[] = [
  { id: "book-showing", label: "Book a showing" },
  { id: "call", label: "Call the agent" },
  { id: "text", label: "Text the agent" },
  { id: "qr", label: "Scan the QR code" },
  { id: "open-house", label: "RSVP to the open house" },
  { id: "custom", label: "Custom call to action" },
  { id: "none", label: "No call to action" },
];

export const ADMIN_EMAIL = "info@skillbinder.com";
export const GUESTBOOK_FORM_URL =
  "https://api.leadconnectorhq.com/widget/form/fZtQ8SLJl8mM683m6ylr";

export const SESSION_COOKIE = "ppb_session";
export const SESSION_DAYS = 30;

/** Webhook endpoints are secrets and live in env only — never hard-code them. */
export function ordersWebhookUrl(): string | null {
  return process.env.GHL_ORDERS_WEBHOOK_URL || null;
}
export function buyerLeadsWebhookUrl(): string | null {
  return process.env.GHL_BUYER_LEADS_WEBHOOK_URL || null;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * The property code Carol uses as the backup identifier is simply the
 * house number from the property's own address — "14108 Cypress Palm
 * Court" -> "14108". Derived at submission time; no assignment or
 * reservation. If two active listings ever share a house number, the
 * street name in Carol's confirm-back disambiguates, by design.
 */
export function propertyCodeFromAddress(address: string): string | null {
  const match = /^\s*(\d+)\s+/.exec(address ?? "");
  return match?.[1] ?? null;
}

/** "14108 Cypress Palm Court" -> "cypress-palm-court" (street name without the number). */
export function tourSlugFromAddress(address: string): string {
  const withoutNumber = address.replace(/^\s*\d+\s+/, "");
  return slugify(withoutNumber);
}

/** "14108 Cypress Palm Court, Fort Myers, FL" tag slug, same shape as the Space. */
export function listingTag(listing: {
  address: string;
  city: string;
  state: string;
}): string {
  return `listing:${slugify(`${listing.address} ${listing.city} ${listing.state}`)}`;
}

export function listingAddressLine(listing: {
  address: string;
  city: string;
  state: string;
  zip: string;
}): string {
  return `${listing.address}, ${listing.city}, ${listing.state} ${listing.zip}`.trim();
}

export function guestbookUrl(listing: {
  address: string;
  city: string;
  state: string;
  zip: string;
}): string {
  const visited = `${listing.address}, ${listing.city}, ${listing.state} ${listing.zip}`;
  return `${GUESTBOOK_FORM_URL}?property_visited=${encodeURIComponent(visited)}`;
}

export function tourPageUrl(subdomain: string, address: string): string {
  return `https://${subdomain}.propertypilot.app/tour/${tourSlugFromAddress(address)}`;
}
