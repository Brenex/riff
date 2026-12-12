import { connection, NextRequest } from "next/server";
import { LIST_ID, readList, storedBase } from "@/lib/lists";
import { renderOpml } from "@/lib/opml";
import { allowRequest, clientKey } from "@/lib/rate";

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  if (!LIST_ID.test(id)) {
    return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (!allowRequest(clientKey(request.headers))) {
    return new Response("Too many requests. Wait a minute and try again.\n", {
      status: 429,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" },
    });
  }

  const list = await readList(id);
  if (!list) {
    return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const base = storedBase(list.base);
  if (!base) {
    return new Response("This list does not have a site address yet.\n", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" },
    });
  }

  return new Response(renderOpml(list.names, base), {
    status: 200,
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
