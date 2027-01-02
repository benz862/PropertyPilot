import { NextResponse } from "next/server";

import { shortLinkByCode } from "@/data/short-links";

/**
 * /g/<code> — the guestbook short link printed on the guestbook sign.
 * 302 to the listing's guestbook form, prefilled with its address.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const listing = shortLinkByCode(code);
  if (!listing) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(listing.guestbookUrl, 302);
}
