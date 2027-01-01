/**
 * MLS fact extraction — one shared path for the two ways facts arrive:
 * the agent pastes MLS text, or uploads the MLS sheet as a PDF and the
 * server extracts its text layer (see /api/builder/mls). Both run
 * through extractMlsFacts here, and both end at the same review list in
 * the tour form: the agent checks and edits the facts, and only on
 * their confirm do the facts prefill the listing fields. Extracted
 * facts are never saved silently.
 *
 * Text layers are layout-unstable — one extractor may put a label and
 * its value on separate lines, another packs several "Label value"
 * pairs onto a single line — so extraction works by SEGMENTING on
 * known labels first, then reading label → value pairs from the
 * segments. Proven against the Fort Myers demo spec sheet through the
 * same pdf-parse the upload route uses.
 *
 * Pure functions only — safe on the client (paste-in) and the server
 * (PDF text). All fields are strings, matching the tour form's state;
 * numeric fields are digit-only strings ("749900", "2486").
 */

export interface MlsFacts {
  address: string;
  city: string;
  state: string;
  zip: string;
  price: string;
  beds: string;
  baths: string;
  sqft: string;
  yearBuilt: string;
  propertyType: string;
  lotSize: string;
  hoaFees: string;
  parking: string;
  pool: string;
  keyFeatures: string;
  description: string;
}

export function emptyMlsFacts(): MlsFacts {
  return {
    address: "", city: "", state: "", zip: "", price: "", beds: "", baths: "",
    sqft: "", yearBuilt: "", propertyType: "", lotSize: "", hoaFees: "",
    parking: "", pool: "", keyFeatures: "", description: "",
  };
}

/** Scalar labels in the facts grid at the top of an MLS sheet. */
const GRID_LABELS: Record<string, keyof MlsFacts> = {
  "list price": "price",
  "price": "price",
  "beds": "beds",
  "bedrooms": "beds",
  "baths": "baths",
  "bathrooms": "baths",
  "living area": "sqft",
  "living sq ft": "sqft",
  "lot size": "lotSize",
  "lot": "lotSize",
  "year built": "yearBuilt",
  "garage": "parking",
  "parking": "parking",
  "pool": "pool",
  "hoa fees": "hoaFees",
  "hoa fee": "hoaFees",
  "hoa": "hoaFees",
};

/** Labels that only act as segment boundaries in the grid (their
    values are never read as another field). */
const GRID_STOPS = ["status", "total under roof"];

const ROOM_LABELS = [
  "Great Room", "Kitchen", "Primary Suite", "Primary Bath",
  "Master Suite", "Master Bath", "Bedroom 2", "Bedroom 3",
  "Bedroom 4 / Den", "Bedroom 4", "Bedroom 5", "Bedroom 1",
  "Dining Room", "Dining", "Foyer", "Covered Lanai", "Lanai",
  "Bath 2", "Bath 3", "Bath 1", "Laundry", "Walk-in Closet",
  "Living Room", "Family Room", "Den", "Office", "Pantry",
  "Patio", "Deck", "Balcony", "Garage", "Pool",
];

const FEATURE_LABELS = [
  "Construction", "Roof", "Windows", "Flooring", "Cooling / Heating",
  "Cooling", "Heating", "Water Heater", "Appliances", "Pool",
  "Community", "HOA", "Taxes", "Directions", "Interior Features",
  "Exterior Features", "Fireplace", "Spa", "View", "Sewer", "Water",
];

const PROPERTY_TYPES = [
  "Single Family Residence",
  "Single Family",
  "Condominium",
  "Condo",
  "Townhouse",
  "Multi-Family",
  "Manufactured Home",
  "Vacant Land",
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** First numeric token in a value, commas stripped ("$749,900" → "749900"). */
function firstNumber(value: string): string {
  const m = value.match(/[\d,]+(?:\.\d+)?/);
  return m ? m[0].replace(/,/g, "") : "";
}

/** "3 full" / "3.5" → "3" / "3.5". */
function cleanCount(value: string): string {
  const n = firstNumber(value);
  if (!n) return "";
  const num = Number(n);
  return Number.isNaN(num) ? "" : String(num);
}

/**
 * Split text into segments that each start with one of the given
 * labels, so "Label value Label value" packed onto one line and
 * "Label\nvalue" on separate lines both become readable pairs.
 * Returns [label, value] pairs in document order.
 */
function segmentOnLabels(text: string, labels: string[]): [string, string][] {
  const sorted = [...labels].sort((a, b) => b.length - a.length).map(escapeRegExp);
  const pattern = new RegExp(`\\b(${sorted.join("|")})\\b`, "gi");
  const hits: { label: string; start: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text)) !== null) {
    hits.push({ label: m[1] ?? "", start: m.index, end: m.index + (m[1] ?? "").length });
  }
  const pairs: [string, string][] = [];
  for (let i = 0; i < hits.length; i++) {
    const hit = hits[i];
    if (!hit) continue;
    const next = hits[i + 1];
    const value = text
      .slice(hit.end, next ? next.start : text.length)
      .replace(/^[:\-–]\s*/, "")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[,\s]+$/, "");
    pairs.push([hit.label, value]);
  }
  return pairs;
}

/** The text between a section header line and the next section. */
function sectionText(lines: string[], header: RegExp, stops: RegExp[]): string {
  const start = lines.findIndex((l) => header.test(l));
  if (start < 0) return "";
  const collected: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (stops.some((s) => s.test(line))) break;
    collected.push(line);
  }
  return collected.join(" ");
}

export function extractMlsFacts(rawText: string): MlsFacts {
  const facts = emptyMlsFacts();
  const text = rawText.replace(/\r\n?/g, "\n");
  const lines = text.split("\n").map((l) => l.trim());

  /* Address line: "14108 Cypress Palm Court, Fort Myers, FL 33919". */
  const addr = text.match(
    /(\d+\s+[A-Za-z0-9 .'#-]+?),\s*([A-Za-z .]+?),\s*([A-Z]{2})\s+(\d{5})(?:-\d{4})?/,
  );
  if (addr) {
    facts.address = (addr[1] ?? "").trim();
    facts.city = (addr[2] ?? "").trim();
    facts.state = (addr[3] ?? "").trim();
    facts.zip = addr[4] ?? "";
  }

  /* Facts grid: everything before PUBLIC REMARKS, segmented on the
     grid labels so both text-layer layouts read the same. */
  const remarksIdx = lines.findIndex((l) => /^public remarks$/i.test(l));
  const gridText = (remarksIdx >= 0 ? lines.slice(0, remarksIdx) : lines.slice(0, 40)).join("\n");
  const gridLabels = [...Object.keys(GRID_LABELS), ...GRID_STOPS];
  const labelled = new Map<keyof MlsFacts, string>();
  for (const [label, value] of segmentOnLabels(gridText, gridLabels)) {
    const key = GRID_LABELS[label.toLowerCase()];
    if (key && value && !labelled.has(key)) labelled.set(key, value);
  }
  // Separate-lines layout: a bare label segment whose value is the
  // whole next line is already a segment pair above when the label
  // starts the line — segmentOnLabels covers both shapes.
  if (labelled.get("price")) facts.price = firstNumber(labelled.get("price") ?? "");
  if (labelled.get("beds")) facts.beds = cleanCount(labelled.get("beds") ?? "");
  if (labelled.get("baths")) facts.baths = cleanCount(labelled.get("baths") ?? "");
  if (labelled.get("sqft")) facts.sqft = firstNumber(labelled.get("sqft") ?? "");
  if (labelled.get("yearBuilt")) {
    const y = (labelled.get("yearBuilt") ?? "").match(/\d{4}/);
    if (y) facts.yearBuilt = y[0];
  }
  if (labelled.get("lotSize")) facts.lotSize = labelled.get("lotSize") ?? "";
  if (labelled.get("parking")) facts.parking = labelled.get("parking") ?? "";
  if (labelled.get("pool")) facts.pool = labelled.get("pool") ?? "";
  if (labelled.get("hoaFees")) facts.hoaFees = labelled.get("hoaFees") ?? "";

  /* Regex fallbacks over the whole text for anything the grid missed
     (compact one-line MLS text, e.g. "4 bd / 3 ba / 2,486 sq ft", and
     the hyphenated forms MLS remarks use: "4-bedroom, 3-bath"). */
  if (!facts.price) {
    const m = text.match(/\$\s?([\d,]{5,})/);
    if (m) facts.price = firstNumber(m[1] ?? "");
  }
  if (!facts.beds) {
    const m =
      text.match(/(\d+)\s*(?:bed|bd|br)\b/i) ??
      text.match(/(\d+)\s*-\s*(?:bed|bedroom)/i) ??
      text.match(/\bbeds\s*[:\-]?\s*(\d+)/i);
    if (m) facts.beds = m[1] ?? "";
  }
  if (!facts.baths) {
    const m =
      text.match(/(\d+(?:\.\d+)?)\s*(?:bath|ba)\b/i) ??
      text.match(/(\d+(?:\.\d+)?)\s*-\s*bath/i) ??
      text.match(/\bbaths\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
    if (m) facts.baths = m[1] ?? "";
  }
  if (!facts.sqft) {
    const m = text.match(/([\d,]+)\s*(?:sq\.?\s?ft|square feet)/i);
    if (m) facts.sqft = firstNumber(m[1] ?? "");
  }
  if (!facts.yearBuilt) {
    const m = text.match(/built\s+(?:in\s+)?(\d{4})/i);
    if (m) facts.yearBuilt = m[1] ?? "";
  }
  if (!facts.lotSize) {
    const m = text.match(/([\d.]+\s*acres?)/i);
    if (m) facts.lotSize = (m[1] ?? "").trim();
  }
  if (!facts.parking) {
    const m = text.match(/(\d+\s*[- ]car\s+garage[^\n.,]*)/i);
    if (m) facts.parking = (m[1] ?? "").trim();
  }

  /* Property type: a known type named anywhere in the sheet. */
  for (const type of PROPERTY_TYPES) {
    if (new RegExp(escapeRegExp(type).replace(/ /g, "\\s+"), "i").test(text)) {
      facts.propertyType = type === "Condo" ? "Condominium" : type;
      break;
    }
  }

  /* Description: the PUBLIC REMARKS section when the sheet has one;
     otherwise the longest paragraph block in the text. */
  if (remarksIdx >= 0) {
    const collected: string[] = [];
    for (let i = remarksIdx + 1; i < lines.length; i++) {
      const line = lines[i] ?? "";
      if (/^[A-Z][A-Z &/]{3,}$/.test(line) && collected.length > 0) break;
      if (/^room dimensions/i.test(line)) break;
      collected.push(line);
    }
    facts.description = collected.join(" ").replace(/\s+/g, " ").trim();
  }
  if (!facts.description) {
    const paragraphs = text
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter((p) => p.length >= 200 && !/room dimensions|features & details/i.test(p));
    paragraphs.sort((a, b) => b.length - a.length);
    if (paragraphs[0]) facts.description = paragraphs[0];
  }

  /* Features & rooms: segmented pairs from their sections. The pool
     and HOA pairs also fill their own fields when the grid missed
     them; taxes and directions are sheet noise, never features. */
  const featurePhrases: string[] = [];
  const featuresRaw = sectionText(lines, /^features & details$/i, [/^floor plan$/i, /^-- \d+ of \d+ --$/]);
  for (const [label, value] of segmentOnLabels(featuresRaw, FEATURE_LABELS)) {
    if (!value) continue;
    const lower = label.toLowerCase();
    if (lower === "taxes" || lower === "directions") continue;
    if (lower === "pool") {
      if (!facts.pool) facts.pool = value;
      featurePhrases.push(`Pool: ${value}`);
      continue;
    }
    if (lower === "hoa") {
      if (!facts.hoaFees) facts.hoaFees = value;
      featurePhrases.push(`HOA: ${value}`);
      continue;
    }
    featurePhrases.push(`${label}: ${value}`);
  }
  if (!facts.hoaFees) {
    const m = text.match(/HOA\s*(?:fees?)?\s*[:\-]?\s*(\$[^\n]+)/i);
    if (m) facts.hoaFees = (m[1] ?? "").trim();
  }
  if (!facts.pool) {
    const m = text.match(/(saltwater\s+pool[^\n.,]*)/i);
    if (m) facts.pool = (m[1] ?? "").trim();
  }
  const roomsRaw = sectionText(lines, /^room dimensions/i, [/^features & details$/i, /^floor plan$/i]);
  for (const [label, value] of segmentOnLabels(roomsRaw, ROOM_LABELS)) {
    if (!value) continue;
    featurePhrases.push(`${label} ${value}`);
  }
  if (featurePhrases.length > 0) {
    facts.keyFeatures = featurePhrases.join(", ");
  }

  return facts;
}

/** One-paragraph facts summary — the same material that seeds the
    listing's Carol knowledge source when the agent confirms facts. */
export function mlsFactsSummary(facts: MlsFacts): string {
  const bits: string[] = [];
  const addressLine = [facts.address, facts.city, facts.state, facts.zip]
    .filter(Boolean)
    .join(", ");
  if (addressLine) bits.push(`Listing facts for ${addressLine}`);
  if (facts.price) bits.push(`$${Number(facts.price).toLocaleString()}`);
  if (facts.beds) bits.push(`${facts.beds} bed`);
  if (facts.baths) bits.push(`${facts.baths} bath`);
  if (facts.sqft) bits.push(`${Number(facts.sqft).toLocaleString()} sq ft`);
  if (facts.yearBuilt) bits.push(`built ${facts.yearBuilt}`);
  if (facts.parking) bits.push(facts.parking);
  if (facts.pool) bits.push(`pool: ${facts.pool}`);
  if (facts.lotSize) bits.push(`lot ${facts.lotSize}`);
  if (facts.hoaFees) bits.push(`HOA ${facts.hoaFees}`);
  return bits.join(" · ");
}
