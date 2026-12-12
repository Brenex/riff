import { NextRequest } from "next/server";
import { feedResponse } from "@/lib/feed-response";
import { parseSubreddits } from "@/lib/names";

export async function GET(
  request: NextRequest,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params;
  if (slug.toLowerCase().endsWith(".rss")) {
    return feedResponse(request, slug.slice(0, -4));
  }

  const parsed = parseSubreddits(slug);
  if (!parsed.ok) {
    return new Response("Not found\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: `/?r=${encodeURIComponent(parsed.names.join("+"))}`,
      "Cache-Control": "no-store",
    },
  });
}
