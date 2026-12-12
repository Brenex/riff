const SUBREDDIT = /^[A-Za-z0-9_]{2,21}$/;

export const MAX_SUBS = 8;
export const DEFAULT_LIMIT = 25;
export const MAX_LIMIT = 40;

export type ParsedNames =
  | { ok: true; names: string[] }
  | { ok: false; message: string };

export function parseLimit(value: string | undefined): number {
  if (value === undefined || value === "") return DEFAULT_LIMIT;
  if (!/^\d{1,3}$/.test(value)) return DEFAULT_LIMIT;
  const n = Number(value);
  if (n < 1) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, n);
}

export const MAX_OPML = 40;

export function parseSubreddits(input: string, max = MAX_SUBS): ParsedNames {
  let text = input.trim();
  if (!text) {
    return { ok: false, message: "Enter a subreddit name." };
  }

  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text);
      const match = url.pathname.match(/\/r\/([^/]+)/i);
      if (match?.[1]) text = decodeURIComponent(match[1]);
    } catch {
      return { ok: false, message: "That address is not a subreddit." };
    }
  }

  text = text.replace(/^\/?r\//i, "").replace(/\/+$/, "").replace(/\.rss$/i, "");

  const parts = text
    .split(/[\s,+]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return { ok: false, message: "Enter a subreddit name." };
  }
  if (parts.length > max) {
    return {
      ok: false,
      message:
        max === MAX_SUBS
          ? `A feed can include up to ${MAX_SUBS} subreddits.`
          : `A dynamic OPML file can include up to ${max} subreddits.`,
    };
  }

  const names: string[] = [];
  for (const part of parts) {
    if (!SUBREDDIT.test(part)) {
      return {
        ok: false,
        message:
          "Subreddit names are 2–21 characters: letters, numbers, and underscores.",
      };
    }
    if (names.some((name) => name.toLowerCase() === part.toLowerCase())) continue;
    names.push(part);
  }

  return { ok: true, names };
}

const FEED_SLUG = /^[A-Za-z0-9_]{2,21}(?:\+[A-Za-z0-9_]{2,21}){0,7}$/;

export function parseFeedSlug(input: string): ParsedNames {
  const text = input.trim();
  if (!FEED_SLUG.test(text)) {
    return { ok: false, message: "Not found" };
  }
  const names: string[] = [];
  for (const part of text.split("+")) {
    if (names.some((name) => name.toLowerCase() === part.toLowerCase())) continue;
    names.push(part);
  }
  return { ok: true, names };
}

export function feedPath(names: string[], limit: number): string {
  const path = `/r/${names.join("+")}.rss`;
  if (limit === DEFAULT_LIMIT) return path;
  return `${path}?n=${limit}`;
}
