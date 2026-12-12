import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const match = request.nextUrl.pathname.match(
    /^\/r\/([A-Za-z0-9_]{2,21}(?:\+[A-Za-z0-9_]{2,21}){0,7})\/\.rss\/?$/,
  );
  if (!match?.[1]) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/r/${match[1]}.rss`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: "/r/:path*",
};
