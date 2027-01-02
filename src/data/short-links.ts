import { members } from "./members";
import { slugify } from "@/lib/builder/config";

/**
 * Short links for signage (Glenn, Jan 2 2027): the QR codes on printed
 * signs carry short propertypilot.app addresses, not the long
 * destinations — /t/<code> is the front door (the listing's tour
 * page), /t/<code>/<room> goes straight to that room's hosted video,
 * and /g/<code> opens the listing's prefilled guestbook form. All are
 * 302 redirects (see src/app/t and src/app/g route handlers).
 *
 * The code is the listing's property code — the house number from its
 * address (14108 Cypress Palm Court → "14108"), the same identifier
 * Carol uses as her backup and the dashboard prints on the tour card.
 *
 * TODAY this registry is a static file in the members.ts pattern,
 * holding the demo listing. It is deliberately shaped as data, not
 * logic: when the builder database is live, code assignment moves to
 * builder_submissions (property_code is already stored there) and
 * this file becomes a fallback for the demo — the route handlers
 * won't change.
 */
export interface ShortLinkRoom {
  slug: string;
  name: string;
  videoUrl: string;
}

export interface ShortLinkListing {
  code: string;
  tourUrl: string;
  guestbookUrl: string;
  rooms: ShortLinkRoom[];
}

/** Room-name → URL slug. slugify covers most ("Great Room" →
    "great-room"); the aliases keep the published demo slugs short. */
const ROOM_SLUG_ALIASES: Record<string, string> = {
  "lanai-and-pool": "lanai-pool",
};

export function roomSlug(name: string): string {
  const base = slugify(name);
  return ROOM_SLUG_ALIASES[base] ?? base;
}

function buildRegistry(): ShortLinkListing[] {
  const listings: ShortLinkListing[] = [];
  for (const member of members) {
    for (const tour of member.tours) {
      const codeMatch = /^\s*(\d+)\s+/.exec(tour.address);
      if (!codeMatch?.[1]) continue;
      listings.push({
        code: codeMatch[1],
        tourUrl: `https://propertypilot.app/members/${member.subdomain}/tour/${tour.slug}`,
        guestbookUrl: tour.guestbookUrl,
        rooms: [
          { slug: "welcome", name: "Welcome", videoUrl: tour.welcomeVideoSrc },
          ...tour.rooms.map((room) => ({
            slug: roomSlug(room.name),
            name: room.name,
            videoUrl: room.videoSrc,
          })),
        ],
      });
    }
  }
  return listings;
}

export const SHORT_LINKS: ShortLinkListing[] = buildRegistry();

export function shortLinkByCode(
  code: string | null | undefined,
): ShortLinkListing | null {
  if (!code) return null;
  return SHORT_LINKS.find((l) => l.code === code) ?? null;
}

export function shortLinkRoom(
  listing: ShortLinkListing,
  roomSlugValue: string,
): ShortLinkRoom | null {
  return listing.rooms.find((r) => r.slug === roomSlugValue) ?? null;
}

/** The room short-link slug for a packet room name, if the registry
    knows this listing's rooms — the signage page matches by name so
    "Lanai and Pool" finds its "lanai-pool" slug. */
export function shortLinkRoomSlugForName(
  listing: ShortLinkListing,
  roomName: string,
): string | null {
  const byName = listing.rooms.find(
    (r) => r.name.toLowerCase() === roomName.trim().toLowerCase(),
  );
  if (byName) return byName.slug;
  const bySlug = listing.rooms.find((r) => r.slug === roomSlug(roomName));
  return bySlug?.slug ?? null;
}
