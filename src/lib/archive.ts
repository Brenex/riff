import { cacheLife } from "next/cache";
import { plainText, postBody } from "./html";
import { MAX_LIMIT, MAX_SUBS } from "./names";
import type { Listing, ListingResult, Post, SubredditInfo } from "./types";

const ORIGIN = "https://arctic-shift.photon-reddit.com";
const HOST = "arctic-shift.photon-reddit.com";
const USER_AGENT = "riff/1.0 (personal subreddit rss; cached about a minute)";

const UNAVAILABLE =
  "The archive didn't answer. FreshRSS keeps the posts it already stored and tries this feed again later.";
const BUSY =
  "The archive is busy. Wait a minute, then reload. A reader that already follows this feed keeps its old posts.";
const NOT_FOUND =
  "No subreddit by that name is in the archive. Private and quarantined subreddits are not included.";

const NAME = /^[a-z0-9_]{2,21}$/;
const POST_ID = /^[a-z0-9]{3,15}$/i;

type Arctic =
  | { ok: true; body: unknown }
  | { ok: false; reason: "busy" | "unavailable" };

let budgetWindow = 0;
let budgetUsed = 0;

function takeSlot(): boolean {
  const now = Date.now();
  if (now - budgetWindow > 60_000) {
    budgetWindow = now;
    budgetUsed = 0;
  }
  if (budgetUsed >= 60) return false;
  budgetUsed += 1;
  return true;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function arctic(
  pathname: string,
  params: Record<string, string>,
): Promise<Arctic> {
  if (!takeSlot()) return { ok: false, reason: "busy" };

  const url = new URL(pathname, ORIGIN);
  if (url.host !== HOST) return { ok: false, reason: "unavailable" };
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": USER_AGENT },
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) {
        let detail = "";
        try {
          const body = (await response.json()) as { error?: unknown };
          if (typeof body.error === "string") detail = body.error.slice(0, 160);
        } catch {
          detail = "";
        }
        const retry =
          attempt === 0 &&
          (response.status === 422 || response.status === 429 || response.status === 503);
        if (retry) {
          await delay(450);
          continue;
        }
        console.error("archive", response.status, detail);
        return { ok: false, reason: response.status === 429 ? "busy" : "unavailable" };
      }
      const body = (await response.json()) as { data?: unknown; error?: unknown };
      if (body && body.data == null && body.error != null) {
        const message = typeof body.error === "string" ? body.error : "";
        if (attempt === 0 && /timeout|slow down/i.test(message)) {
          await delay(450);
          continue;
        }
        console.error("archive", message.slice(0, 160));
        return { ok: false, reason: "unavailable" };
      }
      return { ok: true, body };
    } catch (error) {
      if (attempt === 0) {
        await delay(450);
        continue;
      }
      console.error("archive", error instanceof Error ? error.name : "error");
      return { ok: false, reason: "unavailable" };
    }
  }
  return { ok: false, reason: "unavailable" };
}

function decodeText(value: string): string {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&apos;", "'");
}

function externalUrl(value: unknown, permalink: string): string | null {
  if (typeof value !== "string") return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  url.username = "";
  url.password = "";
  const href = url.href;
  if (href === permalink || href === permalink.replace(/\/$/, "")) return null;
  if (/^https?:\/\/(www\.|old\.)?reddit\.com\/r\/[^/]+\/comments\//i.test(href)) {
    return null;
  }
  return href;
}

function readPosts(body: unknown, requested: string): Post[] | null {
  if (!body || typeof body !== "object" || !Array.isArray((body as { data?: unknown }).data)) {
    return null;
  }
  const posts: Post[] = [];
  for (const item of (body as { data: unknown[] }).data) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    const subreddit = typeof raw.subreddit === "string" ? raw.subreddit : "";
    if (!NAME.test(subreddit.toLowerCase()) || subreddit.toLowerCase() !== requested) continue;
    const id = typeof raw.id === "string" ? raw.id : "";
    if (!POST_ID.test(id)) continue;
    const title = typeof raw.title === "string" ? decodeText(raw.title).trim() : "";
    if (!title) continue;
    const created = typeof raw.created_utc === "number" ? raw.created_utc : Number(raw.created_utc);
    if (!Number.isFinite(created) || created < 1_100_000_000) continue;
    const author = typeof raw.author === "string" && raw.author.trim() ? raw.author.trim() : "unknown";
    const permalink = `https://www.reddit.com/r/${encodeURIComponent(subreddit)}/comments/${id}/`;
    const flair =
      typeof raw.link_flair_text === "string" && raw.link_flair_text.trim()
        ? decodeText(raw.link_flair_text).trim().slice(0, 80)
        : null;
    const selftext = typeof raw.selftext === "string" ? raw.selftext : "";
    posts.push({
      id,
      title,
      author,
      createdAt: new Date(created * 1000).toISOString(),
      subreddit,
      permalink,
      html: postBody({
        selftext,
        externalUrl: externalUrl(raw.url, permalink),
        flair,
        nsfw: raw.over_18 === true,
        spoiler: raw.spoiler === true,
      }),
    });
  }
  return posts;
}

function readMeta(
  body: unknown,
  requested: string,
): Pick<SubredditInfo, "name" | "description" | "subscribers" | "over18"> | null {
  if (!body || typeof body !== "object" || !Array.isArray((body as { data?: unknown }).data)) {
    return null;
  }
  for (const item of (body as { data: unknown[] }).data) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    const name = typeof raw.display_name === "string" ? raw.display_name : "";
    if (!name || name.toLowerCase() !== requested) continue;
    const blurb =
      typeof raw.public_description === "string" && raw.public_description.trim()
        ? raw.public_description
        : typeof raw.description === "string"
          ? raw.description
          : "";
    return {
      name,
      description: plainText(blurb),
      subscribers: typeof raw.subscribers === "number" ? raw.subscribers : null,
      over18: raw.over18 === true,
    };
  }
  return null;
}

async function mapPool<T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    for (;;) {
      const current = next;
      next += 1;
      if (current >= items.length) return;
      results[current] = await fn(items[current] as T);
    }
  }
  const workers = Math.max(1, Math.min(concurrency, items.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results;
}

async function loadOne(
  requested: string,
  limit: number,
): Promise<SubredditInfo & { posts: Post[]; reason: "busy" | "unavailable" | null }> {
  const [postsResult, metaResult] = await Promise.all([
    arctic("/api/posts/search", {
      subreddit: requested,
      sort: "desc",
      limit: String(limit),
      fields: "id,title,author,created_utc,url,selftext,over_18,subreddit,link_flair_text,spoiler",
    }),
    arctic("/api/subreddits/search", {
      subreddit: requested,
      limit: "5",
      fields: "display_name,public_description,subscribers,over18",
    }),
  ]);

  if (!postsResult.ok && postsResult.reason === "busy") {
    return {
      requested,
      name: requested,
      description: "",
      subscribers: null,
      over18: false,
      missing: false,
      failed: true,
      posts: [],
      reason: "busy",
    };
  }

  const posts = postsResult.ok ? readPosts(postsResult.body, requested) : null;
  const meta = metaResult.ok ? readMeta(metaResult.body, requested) : null;

  if (posts === null) {
    return {
      requested,
      name: meta?.name ?? requested,
      description: meta?.description ?? "",
      subscribers: meta?.subscribers ?? null,
      over18: meta?.over18 ?? false,
      missing: false,
      failed: true,
      posts: [],
      reason: postsResult.ok ? "unavailable" : postsResult.reason,
    };
  }

  if (posts.length === 0 && !meta) {
    return {
      requested,
      name: requested,
      description: "",
      subscribers: null,
      over18: false,
      missing: true,
      failed: false,
      posts: [],
      reason: null,
    };
  }

  return {
    requested,
    name: meta?.name ?? posts[0]?.subreddit ?? requested,
    description: meta?.description ?? "",
    subscribers: meta?.subscribers ?? null,
    over18: meta?.over18 ?? false,
    missing: false,
    failed: false,
    posts,
    reason: null,
  };
}

function failure(reason: "busy" | "unavailable"): ListingResult {
  return {
    ok: false,
    code: reason,
    message: reason === "busy" ? BUSY : UNAVAILABLE,
  };
}

async function loadListing(key: string, limit: number): Promise<ListingResult> {
  const names = key.split(",").filter(Boolean);
  const capped = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit)));
  if (
    names.length === 0 ||
    names.length > MAX_SUBS ||
    names.some((name) => !NAME.test(name))
  ) {
    return { ok: false, code: "not_found", message: NOT_FOUND };
  }

  const loaded = await mapPool(names, 2, (name) => loadOne(name, capped));
  const subs = loaded.map((sub) => ({
    requested: sub.requested,
    name: sub.name,
    description: sub.description,
    subscribers: sub.subscribers,
    over18: sub.over18,
    missing: sub.missing,
    failed: sub.failed,
  }));
  if (subs.every((sub) => sub.missing)) {
    return { ok: false, code: "not_found", message: NOT_FOUND };
  }
  const found = subs.some((sub) => !sub.missing && !sub.failed);
  if (!found) {
    const busy = loaded.every((sub) => sub.missing || sub.reason === "busy");
    return failure(busy ? "busy" : "unavailable");
  }

  const posts = loaded
    .flatMap((sub) => sub.posts)
    .sort((a, b) => {
      const byDate = b.createdAt.localeCompare(a.createdAt);
      return byDate === 0 ? b.id.localeCompare(a.id) : byDate;
    })
    .slice(0, capped);

  return {
    ok: true,
    subs,
    posts,
    etag: `"${posts.map((post) => post.id).join("-") || "empty"}"`,
  };
}

async function getListingCached(key: string, limit: number): Promise<ListingResult> {
  "use cache";
  try {
    const result = await loadListing(key, limit);
    if (!result.ok && result.code !== "not_found") {
      cacheLife({ stale: 0, revalidate: 30, expire: 90 });
    } else {
      cacheLife("minutes");
    }
    return result;
  } catch (error) {
    console.error("riff listing", error instanceof Error ? error.name : "unknown");
    cacheLife({ stale: 0, revalidate: 30, expire: 90 });
    return failure("unavailable");
  }
}

const recent = new Map<string, Listing>();

function remember(id: string, listing: Listing) {
  if (recent.has(id)) recent.delete(id);
  recent.set(id, listing);
  if (recent.size > 100) {
    const oldest = recent.keys().next().value;
    if (oldest) recent.delete(oldest);
  }
}

export async function getListing(key: string, limit: number): Promise<ListingResult> {
  const id = `${limit}:${key}`;
  const result = await getListingCached(key, limit);
  if (result.ok) {
    remember(id, result);
    return result;
  }
  if (result.code !== "not_found") {
    const previous = recent.get(id);
    if (previous) return previous;
  }
  return result;
}
