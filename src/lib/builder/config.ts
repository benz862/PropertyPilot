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
  /** Voice-sample audio (public asset, named by host id). The form hides
      the hear control until the file actually exists. */
  sampleSrc: string;
}

/** The one standard line every host sample speaks. */
export const HOST_SAMPLE_LINE =
  "Hi, I'm <Name> — welcome to this beautiful home. Come on in, and let me show you around.";

export function hostSampleSrc(hostId: string): string {
  return `https://kctnaksisybxpsikbonz.supabase.co/storage/v1/object/public/audio-pages/propertypilot-host-samples/${hostId}.mp3`;
}

export const HOSTS: PresetHost[] = [
  { id: "maya", name: "Maya", blurb: "Warm, polished, confident", sampleSrc: hostSampleSrc("maya") },
  { id: "daniel", name: "Daniel", blurb: "Steady, friendly, assured", sampleSrc: hostSampleSrc("daniel") },
  { id: "sofia", name: "Sofia", blurb: "Bright, elegant, welcoming", sampleSrc: hostSampleSrc("sofia") },
  { id: "robert", name: "Robert", blurb: "Calm, seasoned, trustworthy", sampleSrc: hostSampleSrc("robert") },
  { id: "priya", name: "Priya", blurb: "Crisp, warm, professional", sampleSrc: hostSampleSrc("priya") },
  { id: "arjun", name: "Arjun", blurb: "Energetic, clear, upbeat", sampleSrc: hostSampleSrc("arjun") },
  { id: "jasmine", name: "Jasmine", blurb: "Relaxed, personable, natural", sampleSrc: hostSampleSrc("jasmine") },
  { id: "marcus", name: "Marcus", blurb: "Confident, smooth, engaging", sampleSrc: hostSampleSrc("marcus") },
  { id: "mei-lin", name: "Mei-Lin", blurb: "Gentle, precise, gracious", sampleSrc: hostSampleSrc("mei-lin") },
  { id: "kenji", name: "Kenji", blurb: "Composed, clear, courteous", sampleSrc: hostSampleSrc("kenji") },
];

export interface PresetVoice {
  id: string;
  name: string;
  /** When set, this voice is the matched "own voice" of that preset host:
      cast to who the host is (age, gender, natural speech style).
      Selecting the host in the form auto-selects this voice; the member
      can still override with any other voice or their own upload. */
  hostId?: string;
}

export const VOICES: PresetVoice[] = [
  // The four generic voices — also the matched voices for Maya, Daniel,
  // Jasmine and Robert. They remain available to everyone as alternates.
  { id: "warm-female", name: "Warm & Friendly — Female", hostId: "maya" },
  { id: "confident-male", name: "Confident & Polished — Male", hostId: "daniel" },
  { id: "bright-female", name: "Bright & Energetic — Female", hostId: "jasmine" },
  { id: "calm-male", name: "Calm & Authoritative — Male", hostId: "robert" },
  // Matched voices cast for the remaining hosts.
  { id: "sofia-latina-warm", name: "Warm & Natural — Female · Latina warmth", hostId: "sofia" },
  { id: "priya-indian-warm", name: "Warm — Female · Indian English", hostId: "priya" },
  { id: "arjun-indian-friendly", name: "Friendly — Male · Indian English", hostId: "arjun" },
  { id: "marcus-deep-warm", name: "Deep & Warm — Male · natural African American", hostId: "marcus" },
  { id: "mei-lin-clear", name: "Calm & Clear — Female · light Chinese accent", hostId: "mei-lin" },
  { id: "kenji-measured", name: "Calm & Measured — Male · light Japanese accent", hostId: "kenji" },
];

export function voiceById(id: string | null | undefined): PresetVoice | null {
  if (!id) return null;
  return VOICES.find((v) => v.id === id) ?? null;
}

/** The matched "own voice" for a preset host, if one is cast for them. */
export function matchedVoiceForHost(hostId: string | null | undefined): PresetVoice | null {
  if (!hostId) return null;
  return VOICES.find((v) => v.hostId === hostId) ?? null;
}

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
