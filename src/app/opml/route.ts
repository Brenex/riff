import { connection, NextRequest } from "next/server";
import { MAX_OPML, parseSubreddits } from "@/lib/names";
import { publicBase, renderOpml } from "@/lib/opml";
import { allowRequest, clientKey } from "@/lib/rate";

function text(status: number, message: string, extra?: Record<string, string>): Response {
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

export async function GET(request: NextRequest) {
  await connection();
  if ((process.env.CURSOR_APP_ID?.trim() ?? "") !== "") {
    return text(404, "Not found");
  }
  const parsed = parseSubreddits(request.nextUrl.searchParams.get("r") ?? "", MAX_OPML);
  if (!parsed.ok) return text(400, parsed.message);

  const base = publicBase(request.nextUrl.searchParams.get("b"));
  if (!base) return text(400, "This OPML file needs the site address it was copied from.");

  if (!allowRequest(clientKey(request.headers))) {
    return text(429, "Too many requests. Wait a minute and try again.", { "Retry-After": "60" });
  }

  return new Response(renderOpml(parsed.names, base), {
    status: 200,
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
