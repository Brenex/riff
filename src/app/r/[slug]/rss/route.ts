import { NextRequest } from "next/server";
import { feedResponse } from "@/lib/feed-response";

export async function GET(
  request: NextRequest,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params;
  return feedResponse(request, slug);
}
