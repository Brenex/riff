import { connection, NextRequest } from "next/server";
import { createList, cleanNames } from "@/lib/lists";
import { publicBase } from "@/lib/opml";
import { allowRequest, clientKey } from "@/lib/rate";
import { allowsWrite } from "@/lib/write-guard";

export async function POST(request: NextRequest) {
  await connection();
  if (!allowsWrite(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const key = clientKey(request.headers);
  if (!allowRequest(key) || !allowRequest(`list-create:${key}`, 8, 60 * 60 * 1000)) {
    return Response.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60" } });
  }

  let body: { base?: unknown; names?: unknown } = {};
  try {
    body = (await request.json()) as { base?: unknown; names?: unknown };
  } catch {
    body = {};
  }
  const base = publicBase(typeof body.base === "string" ? body.base : null) ?? "";
  const created = await createList(base, cleanNames(body.names));
  if (!created) {
    return Response.json({ error: "Too many reading lists" }, { status: 429, headers: { "Retry-After": "3600" } });
  }
  return Response.json({ id: created.id, token: created.token, readToken: created.readToken }, { status: 201 });
}
