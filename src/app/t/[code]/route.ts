import { NextResponse } from "next/server";

import { shortLinkByCode } from "@/data/short-links";

/**
 * /t/<code> — the front-door short link printed on signage.
 * 302 to the listing's tour page (see src/data/short-links.ts).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const listing = shortLinkByCode(code);
  if (!listing) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(listing.tourUrl, 302);
}
