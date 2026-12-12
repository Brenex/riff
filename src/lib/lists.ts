import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";
import { MAX_OPML, parseSubreddits } from "./names";
import { publicBase } from "./opml";

export const LIST_ID = /^[a-f0-9]{32}$/;

type SubRow = { name: string; base: string };

export function cleanNames(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const names: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const parsed = parseSubreddits(item);
    if (!parsed.ok || parsed.names.length !== 1) continue;
    const name = parsed.names[0];
    if (!name) continue;
    if (names.some((kept) => kept.toLowerCase() === name.toLowerCase())) continue;
    names.push(name);
    if (names.length >= MAX_OPML) break;
  }
  return names;
}

const LIST_CAP = 2000;

export async function createList(
  base: string,
  names: string[],
): Promise<{ id: string; token: string; readToken: string } | null> {
  await sql(
    `delete from lists
     where created_at < now() - interval '7 days'
       and not exists (select 1 from list_subs where list_subs.list_id = lists.id)`,
  );
  const counted = await sql<{ n: number }>("select count(*)::int as n from lists");
  if (Number(counted[0]?.n ?? 0) >= LIST_CAP) return null;
  const id = randomBytes(16).toString("hex");
  const token = randomBytes(32).toString("hex");
  const readToken = randomBytes(32).toString("hex");
  await sql("insert into lists (id, base, write_token_hash, read_token_hash) values ($1, $2, $3, $4)", [
    id,
    base,
    tokenHash(token),
    tokenHash(readToken),
  ]);
  await replaceSubs(id, names);
  return { id, token, readToken };
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(storedHash: string, token: string): boolean {
  if (storedHash === "" || !/^[a-f0-9]{64}$/.test(storedHash) || !/^[a-f0-9]{64}$/i.test(token)) return false;
  const actual = Buffer.from(storedHash, "hex");
  const given = Buffer.from(tokenHash(token), "hex");
  return actual.length === given.length && timingSafeEqual(actual, given);
}

export async function readListForFeed(
  id: string,
  readToken: string,
): Promise<{ base: string; names: string[] } | null> {
  const gate = await sql<{ read_token_hash: string }>("select read_token_hash from lists where id = $1", [id]);
  const hash = gate[0]?.read_token_hash;
  if (!hash || !tokenMatches(hash, readToken)) return null;
  return readList(id);
}

export async function issueReadToken(id: string, writeToken: string): Promise<string | null> {
  const allowed = await authorizeList(id, writeToken);
  if (allowed !== "ok") return null;
  const readToken = randomBytes(32).toString("hex");
  await sql("update lists set read_token_hash = $2 where id = $1", [id, tokenHash(readToken)]);
  return readToken;
}

export async function readList(id: string): Promise<{ base: string; names: string[] } | null> {
  const rows = await sql<SubRow>(
    `select lists.base, list_subs.name
     from lists
     left join list_subs on list_subs.list_id = lists.id
     where lists.id = $1
     order by list_subs.position`,
    [id],
  );
  if (rows.length === 0) return null;
  return {
    base: rows[0]?.base ?? "",
    names: rows.flatMap((row) => (row.name ? [row.name] : [])),
  };
}

export async function authorizeList(id: string, token: string): Promise<"ok" | "missing" | "forbidden"> {
  const existing = await sql<{ write_token_hash: string }>(
    "select write_token_hash from lists where id = $1",
    [id],
  );
  const row = existing[0];
  if (!row) return "missing";
  if (!tokenMatches(row.write_token_hash, token)) return "forbidden";
  return "ok";
}

export async function replaceList(
  id: string,
  token: string,
  base: string,
  names: string[],
): Promise<"ok" | "missing" | "forbidden"> {
  const allowed = await authorizeList(id, token);
  if (allowed !== "ok") return allowed;
  await sql("update lists set base = $2 where id = $1", [id, base]);
  await replaceSubs(id, names);
  return "ok";
}

async function replaceSubs(id: string, names: string[]): Promise<void> {
  const current = await sql<{ name: string }>(
    "select name from list_subs where list_id = $1 order by position",
    [id],
  );
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  for (const row of current) {
    if (!wanted.has(row.name.toLowerCase())) {
      await sql("delete from list_subs where list_id = $1 and name = $2", [id, row.name]);
    }
  }
  const have = new Set(current.map((row) => row.name.toLowerCase()));
  let position = current.length;
  for (const name of names) {
    if (have.has(name.toLowerCase())) continue;
    await sql("insert into list_subs (list_id, name, position) values ($1, $2, $3)", [id, name, position]);
    position += 1;
  }
}

export function storedBase(value: string): string | null {
  return publicBase(value);
}
