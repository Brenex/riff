import { connection, NextRequest } from "next/server";
import { LIST_ID, readListForFeed, storedBase } from "@/lib/lists";
import { renderOpml } from "@/lib/opml";
import { allowRequest, clientKey } from "@/lib/rate";

const READ_TOKEN = /^[a-f0-9]{64}$/i;

function notFound(): Response {
  return new Response("Not found\n", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(
  request: NextRequest,
  ctx: { params: Promise<{ id: string; readToken: string }> },
) {
  await connection();
  const { id, readToken } = await ctx.params;
  if (!LIST_ID.test(id) || !READ_TOKEN.test(readToken)) return notFound();
  if (!allowRequest(clientKey(request.headers))) {
    return new Response("Too many requests. Wait a minute and try again.\n", {
      status: 429,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60", "Cache-Control": "no-store" },
    });
  }

  const list = await readListForFeed(id, readToken);
  if (!list) return notFound();
  const base = storedBase(list.base);
  if (!base) {
    return new Response("This list does not have a site address yet.\n", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60", "Cache-Control": "no-store" },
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
