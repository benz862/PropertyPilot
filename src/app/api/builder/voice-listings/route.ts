import { NextResponse } from "next/server";

import { listVoiceAiListings } from "@/lib/builder/service";

/**
 * Voice AI (Carol) property identification — the website half.
 *
 * Returns one record per Voice-AI-enabled active listing: property code
 * (the house number), full address, community name where present, agent,
 * and the listing's knowledge source (the facts Carol may use).
 *
 * Intended call flow (the phone agent itself lives in
 * GoHighLevel/ElevenLabs and is out of scope here):
 *   1. Carol asks which property the caller means.
 *   2. She fuzzy-matches the spoken address — street number + street
 *      name, or community name — against these records.
 *   3. She confirms the match back to the caller.
 *   4. On confirmation she loads that record's knowledgeSource.
 *   5. No clean match -> she asks for the house number (propertyCode).
 *
 * Guarded by the platform API key (PLATFORM_API_KEY) in the
 * x-platform-api-key header. Without the key configured, the route
 * answers 503 not_configured rather than exposing the data.
 */
export async function GET(request: Request) {
  const key = process.env.PLATFORM_API_KEY || null;
  if (!key) {
    return NextResponse.json(
      { ok: false, error: "not_configured", detail: "PLATFORM_API_KEY is not set." },
      { status: 503 },
    );
  }
  if (request.headers.get("x-platform-api-key") !== key) {
    return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 });
  }
  try {
    const listings = await listVoiceAiListings();
    return NextResponse.json({ ok: true, listings });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not load listings." },
      { status: 500 },
    );
  }
}
