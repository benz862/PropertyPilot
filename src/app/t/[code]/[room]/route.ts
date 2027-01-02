import { NextResponse } from "next/server";

import { shortLinkByCode, shortLinkRoom } from "@/data/short-links";

/**
 * /t/<code>/<room> — a room's short link, printed on that room's sign
 * and tent card. 302 straight to the room's hosted video file.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string; room: string }> },
) {
  const { code, room } = await params;
  const listing = shortLinkByCode(code);
  if (!listing) return new NextResponse("Not found", { status: 404 });
  const target = shortLinkRoom(listing, room);
  if (!target) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(target.videoUrl, 302);
}
