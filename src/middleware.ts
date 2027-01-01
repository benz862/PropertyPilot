import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const APEX_DOMAIN = "propertypilot.app";
// Single DNS label: lowercase letters, digits and hyphens, no leading/trailing hyphen.
const MEMBER_LABEL = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/**
 * Member subdomains: <name>.propertypilot.app serves that member's pages by
 * rewriting to /members/<name><path>. The apex site, www, /api routes and
 * static assets are left untouched.
 */
export function middleware(request: NextRequest) {
  const host = ((request.headers.get("host") ?? "").split(":")[0] ?? "").toLowerCase();

  // Apex and www keep the normal site.
  if (host === APEX_DOMAIN || host === `www.${APEX_DOMAIN}`) {
    return NextResponse.next();
  }

  if (!host.endsWith(`.${APEX_DOMAIN}`)) {
    return NextResponse.next();
  }

  const subdomain = host.slice(0, host.length - APEX_DOMAIN.length - 1);

  // Only a single, simple member label is rewritten.
  if (subdomain.includes(".") || !MEMBER_LABEL.test(subdomain)) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;

  // Don't double-rewrite member paths, and leave file-like assets alone.
  if (pathname.startsWith("/members/") || /\.[a-z0-9]+$/i.test(pathname)) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = `/members/${subdomain}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
