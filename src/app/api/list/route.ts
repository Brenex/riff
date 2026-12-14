import { connection, NextRequest } from "next/server";
import { requireIdentity } from "../../../../cursor/identity";
import { cleanNames, loadOwnerList, saveOwnerList } from "@/lib/lists";
import { publicBase } from "@/lib/opml";
import { allowRequest, clientKey } from "@/lib/rate";
import { allowsWrite } from "@/lib/write-guard";

function ownerKey(identity: { stage: string; sub: string }): string {
  return `${identity.stage}:${identity.sub}`;
}

const privateJson = { "cache-control": "private, no-store" };

export async function GET(request: NextRequest) {
  await connection();
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (!allowRequest(clientKey(request.headers))) {
    return Response.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60", ...privateJson } });
  }
  const list = await loadOwnerList(ownerKey(identity));
  return Response.json(
    { id: list.id, readToken: list.readToken, names: list.names },
    { headers: privateJson },
  );
}

export async function PUT(request: NextRequest) {
  await connection();
  if (!allowsWrite(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (!allowRequest(clientKey(request.headers))) {
    return Response.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60", ...privateJson } });
  }

  let body: { base?: unknown; names?: unknown };
  try {
    body = (await request.json()) as { base?: unknown; names?: unknown };
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  const base = publicBase(typeof body.base === "string" ? body.base : null) ?? "";
  const list = await saveOwnerList(ownerKey(identity), base, cleanNames(body.names));
  return Response.json(
    { id: list.id, readToken: list.readToken, names: list.names },
    { headers: privateJson },
  );
}
