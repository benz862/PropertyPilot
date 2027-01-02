export interface RoomVideo {
  name: string;
  videoSrc: string;
  posterSrc: string;
}

export interface MemberTour {
  slug: string;
  headline: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  price: string;
  beds: number;
  baths: number;
  sqft: string;
  yearBuilt: number;
  propertyType: string;
  features: { label: string; value: string }[];
  welcomeVideoSrc: string;
  heroPhotoSrc: string;
  rooms: RoomVideo[];
  guestbookUrl: string;
  isDemo: boolean;
  /** The tour's voice-agent (Carol) phone line, when the tour carries the
      Voice AI add-on. Absent = no voice agent on this listing. */
  carolPhone?: string;
  /** True when a sold tour's 90-day showcase has run out: the tour page
      serves a branded "This tour has ended" page instead of the tour.
      Only builder-resolved tours can be ended; the static registry
      carries no sold state. */
  ended?: boolean;
}

export interface Member {
  subdomain: string;
  agentName: string;
  brokerage: string;
  phoneDisplay: string;
  phoneHref: string;
  email: string;
  tours: MemberTour[];
}

const MEDIA_BASE =
  "https://kctnaksisybxpsikbonz.supabase.co/storage/v1/object/public/audio-pages/propertypilot-tours/demo";

export const members: Member[] = [
  {
    subdomain: "demo",
    agentName: "David Demo",
    brokerage: "ABC Realty",
    phoneDisplay: "(239) 372-5111",
    phoneHref: "tel:+12393725111",
    email: "bombdon@gmail.com",
    tours: [
      {
        slug: "cypress-palm-court",
        headline: "Brand-new modern Florida living in The Palms at Cypress",
        address: "14108 Cypress Palm Court",
        city: "Fort Myers",
        state: "FL",
        zip: "33919",
        price: "$749,900",
        beds: 4,
        baths: 3,
        sqft: "2,486",
        yearBuilt: 2026,
        propertyType: "Single-story home",
        features: [
          { label: "Bedrooms", value: "4" },
          { label: "Bathrooms", value: "3" },
          { label: "Living area", value: "2,486 sq ft" },
          { label: "Year built", value: "2026" },
          { label: "Pool", value: "Saltwater, 30 × 14" },
          { label: "Lanai", value: "Covered, 24 × 12" },
          { label: "Garage", value: "2-car" },
          { label: "Style", value: "Single story" },
        ],
        welcomeVideoSrc: `${MEDIA_BASE}/welcome.mp4`,
        heroPhotoSrc: `${MEDIA_BASE}/01-exterior.jpg`,
        rooms: [
          {
            name: "Great Room",
            videoSrc: `${MEDIA_BASE}/great-room.mp4`,
            posterSrc: `${MEDIA_BASE}/03-great-room.jpg`,
          },
          {
            name: "Kitchen",
            videoSrc: `${MEDIA_BASE}/kitchen.mp4`,
            posterSrc: `${MEDIA_BASE}/04-kitchen.jpg`,
          },
          {
            name: "Primary Suite",
            videoSrc: `${MEDIA_BASE}/primary-suite.mp4`,
            posterSrc: `${MEDIA_BASE}/06-primary-suite.jpg`,
          },
          {
            name: "Lanai and Pool",
            videoSrc: `${MEDIA_BASE}/lanai-pool.mp4`,
            posterSrc: `${MEDIA_BASE}/11-lanai-pool.jpg`,
          },
        ],
        guestbookUrl:
          "https://api.leadconnectorhq.com/widget/form/fZtQ8SLJl8mM683m6ylr?property_visited=14108%20Cypress%20Palm%20Court%2C%20Fort%20Myers%2C%20FL%2033919",
        isDemo: true,
      },
    ],
  },
];

export function getMember(subdomain: string): Member | undefined {
  return members.find((m) => m.subdomain === subdomain.toLowerCase());
}

export function getTour(member: Member, slug: string): MemberTour | undefined {
  return member.tours.find((t) => t.slug === slug);
}
