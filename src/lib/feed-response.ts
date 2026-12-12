import { NextRequest } from "next/server";
import { getListing } from "./archive";
import { feedPath, parseFeedSlug, parseLimit } from "./names";
import { allowRequest, clientKey } from "./rate";
import { renderRss } from "./rss";

function text(
  status: number,
  message: string,
  extra?: Record<string, string>,
): Response {
  return new Response(`${message}\n`, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    },
  });
}

export async function feedResponse(request: NextRequest, rawName: string): Promise<Response> {
  const parsed = parseFeedSlug(rawName);
  if (!parsed.ok) return text(404, parsed.message);

  if (!allowRequest(clientKey(request.headers))) {
    return text(429, "Too many requests. Wait a minute and try again.", {
      "Retry-After": "60",
    });
  }

  const limit = parseLimit(request.nextUrl.searchParams.get("n") ?? undefined);
  const listing = await getListing(
    parsed.names.map((name) => name.toLowerCase()).join(","),
    limit,
  );

  if (!listing.ok) {
    const status = listing.code === "not_found" ? 404 : 503;
    return text(status, listing.message, status === 503 ? { "Retry-After": "60" } : undefined);
  }

  const path = feedPath(parsed.names, limit);
  if (request.headers.get("if-none-match") === listing.etag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: listing.etag,
        "Cache-Control": "public, max-age=60, stale-while-revalidate=120",
      },
    });
  }

  return new Response(renderRss(listing, path), {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=60, stale-while-revalidate=120",
      ETag: listing.etag,
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
