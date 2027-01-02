import { getMember, type Member, type MemberTour } from "@/data/members";
import { guestbookUrl, tourSlugFromAddress } from "@/lib/builder/config";
import {
  builderDb,
  type BuilderAccount,
  type BuilderSubmission,
} from "@/lib/builder/db";
import {
  findAccountBySubdomain,
  isSoldExpired,
  type ListingInput,
} from "@/lib/builder/service";

/**
 * THE MEMBER REGISTRY BRIDGE.
 *
 * Member pages (/members/<name>, rewritten from <name>.propertypilot.app)
 * used to resolve ONLY from the hand-wired static registry in
 * src/data/members.ts. They now resolve from the Tour Builder's own data:
 * a builder account's personal_subdomain + its submitted tours produce the
 * member's pages automatically — no hand-editing of members.ts.
 *
 * Resolution order: builder database first; the static registry stays as
 * the fallback/seed source so the demo member never breaks. Any builder-DB
 * error (tables not migrated yet, DB unreachable) falls back to the static
 * registry, and a name found in neither is a true 404.
 *
 * A submission becomes a public tour once it exists as a submission (the
 * builder only stores submitted tours — drafts never reach this table).
 * A sold tour keeps serving as a showcase for 90 days, then arrives
 * here flagged `ended` and its page serves "This tour has ended".
 * Hosted video URLs are attached by production outside the packet, so a
 * brand-new builder tour renders with its photos first and gains videos
 * when production links them (the bespoke demo page pattern).
 */

/** PropertyPilot's own Carol line — carried by tours with Voice AI. */
export const CAROL_PHONE_DISPLAY = "(239) 372-5111";

interface StoredPacket {
  listing?: ListingInput;
  rooms?: { name?: string }[];
  media?: { welcomePhotoUrl?: string; roomPhotoUrls?: string[] };
  voiceAi?: { included?: boolean };
}

function formatPrice(value: number | null | undefined): string {
  if (!value) return "";
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function tourFromSubmission(submission: BuilderSubmission): MemberTour | null {
  const packet = (submission.packet ?? {}) as StoredPacket;
  const listing = packet.listing;
  if (!listing?.address) return null;

  const features: { label: string; value: string }[] = [];
  const add = (label: string, value: string | null | undefined) => {
    if (value) features.push({ label, value });
  };
  add("Bedrooms", listing.beds ? String(listing.beds) : null);
  add("Bathrooms", listing.baths ? String(listing.baths) : null);
  add(
    "Living area",
    listing.sqft ? `${listing.sqft.toLocaleString("en-US")} sq ft` : null,
  );
  add("Year built", listing.yearBuilt ? String(listing.yearBuilt) : null);
  add("Pool", listing.pool);
  add("Parking", listing.parking);
  add("Lot", listing.lotSize);
  add("HOA", listing.hoaFees);
  add("Community", listing.community);

  return {
    slug: tourSlugFromAddress(listing.address),
    headline: listing.headline || listing.community || listing.address,
    address: listing.address,
    city: listing.city,
    state: listing.state,
    zip: listing.zip,
    price: formatPrice(listing.price),
    beds: listing.beds ?? 0,
    baths: listing.baths ?? 0,
    sqft: listing.sqft ? listing.sqft.toLocaleString("en-US") : "",
    yearBuilt: listing.yearBuilt ?? 0,
    propertyType: listing.propertyType || "Home",
    features,
    welcomeVideoSrc: "",
    heroPhotoSrc: packet.media?.welcomePhotoUrl ?? "",
    rooms: (packet.rooms ?? []).map((room, index) => ({
      name: room.name ?? "",
      videoSrc: "",
      posterSrc: packet.media?.roomPhotoUrls?.[index] ?? "",
    })),
    guestbookUrl: guestbookUrl(listing),
    isDemo: false,
    carolPhone: packet.voiceAi?.included ? CAROL_PHONE_DISPLAY : undefined,
    ended: isSoldExpired(submission),
  };
}

async function memberFromBuilder(
  subdomain: string,
): Promise<Member | undefined> {
  const account: BuilderAccount | null =
    await findAccountBySubdomain(subdomain);
  if (!account) return undefined;

  const { data } = await builderDb()
    .from("builder_submissions")
    .select("*")
    .eq("account_id", account.id)
    .order("created_at", { ascending: false });
  const tours = ((data as BuilderSubmission[] | null) ?? [])
    .map(tourFromSubmission)
    .filter((tour): tour is MemberTour => tour !== null);

  const phone = account.phone ?? "";
  const digits = phone.replace(/\D/g, "").replace(/^1/, "");
  return {
    subdomain: account.personal_subdomain,
    agentName: account.name,
    brokerage: account.brokerage ?? "",
    phoneDisplay: phone,
    phoneHref: digits ? `tel:+1${digits}` : `mailto:${account.email}`,
    email: account.email,
    tours,
  };
}

/**
 * Resolve a member for the public pages: builder data first, static
 * registry as the fallback/seed. Undefined = true 404.
 */
export async function resolveMember(
  subdomain: string,
): Promise<Member | undefined> {
  const key = subdomain.toLowerCase();
  try {
    const fromBuilder = await memberFromBuilder(key);
    if (fromBuilder) return fromBuilder;
  } catch {
    // Builder tables not live yet (or DB unreachable): the static registry
    // below keeps the seeded members serving.
  }
  return getMember(key);
}
