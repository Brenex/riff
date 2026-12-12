import { connection, NextRequest } from "next/server";
import { cleanNames, LIST_ID, readList, replaceList } from "@/lib/lists";
import { publicBase } from "@/lib/opml";
import { allowRequest, clientKey } from "@/lib/rate";
import { allowsWrite } from "@/lib/write-guard";

function badId(): Response {
  return Response.json({ error: "Not found" }, { status: 404 });
}

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  if (!LIST_ID.test(id)) return badId();
  if (!allowRequest(clientKey(request.headers))) {
    return Response.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const list = await readList(id);
  if (!list) return badId();
  return Response.json({ names: list.names });
}

export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  if (!allowsWrite(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await ctx.params;
  if (!LIST_ID.test(id)) return badId();
  if (!allowRequest(clientKey(request.headers))) {
    return Response.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60" } });
  }

  let body: { base?: unknown; names?: unknown };
  try {
    body = (await request.json()) as { base?: unknown; names?: unknown };
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  const base = publicBase(typeof body.base === "string" ? body.base : null) ?? "";
  const saved = await replaceList(id, base, cleanNames(body.names));
  if (!saved) return badId();
  return Response.json({ ok: true });
}
