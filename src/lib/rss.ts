import type { Listing, Post } from "./types";
import { cdata, xmlEscape } from "./xml";

function httpDate(iso: string): string {
  return new Date(iso).toUTCString();
}

function renderItem(post: Post): string {
  return `<item>
<title>${xmlEscape(post.title)}</title>
<link>${xmlEscape(post.permalink)}</link>
<guid isPermaLink="true">${xmlEscape(post.permalink)}</guid>
<pubDate>${httpDate(post.createdAt)}</pubDate>
<dc:creator>${xmlEscape(post.author)}</dc:creator>
<category>${xmlEscape(post.subreddit)}</category>
<description>${cdata(post.html)}</description>
</item>`;
}

function channelDescription(listing: Listing): string {
  const found = listing.subs.filter((sub) => !sub.missing && !sub.failed);
  const names = found.map((sub) => `r/${sub.name}`);
  const lead =
    names.length === 0
      ? "Newest subreddit posts."
      : names.length === 1
        ? `Newest posts in ${names[0]}.`
        : `Newest posts in ${names.join(", ")}.`;
  const blurb = found.find((sub) => sub.description)?.description;
  const missing = listing.subs
    .filter((sub) => sub.missing)
    .map((sub) => `r/${sub.requested}`);
  const failed = listing.subs
    .filter((sub) => sub.failed)
    .map((sub) => `r/${sub.requested}`);
  const notes = [
    lead,
    blurb,
    "Republished from the Arctic Shift archive, because Reddit no longer serves subreddit RSS.",
  ];
  if (missing.length) notes.push(`${missing.join(", ")} is not in the archive.`);
  if (failed.length) notes.push(`${failed.join(", ")} could not be loaded this time.`);
  return notes.filter(Boolean).join(" ");
}

export function renderRss(listing: Listing, selfPath: string): string {
  const found = listing.subs.filter((sub) => !sub.missing && !sub.failed);
  const title = found.length > 0 ? `r/${found.map((sub) => sub.name).join("+")}` : "Riff";
  const redditPath =
    found.length > 0 ? found.map((sub) => encodeURIComponent(sub.name)).join("+") : "";
  const link = redditPath
    ? `https://www.reddit.com/r/${redditPath}/`
    : "https://www.reddit.com/";
  const newest = listing.posts[0]?.createdAt;

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${xmlEscape(title)}</title>
<link>${xmlEscape(link)}</link>
<description>${xmlEscape(channelDescription(listing))}</description>
<language>en</language>
<ttl>15</ttl>
<generator>Riff</generator>
${newest ? `<lastBuildDate>${httpDate(newest)}</lastBuildDate>` : ""}
<atom:link href="${xmlEscape(selfPath)}" rel="self" type="application/rss+xml"/>
${listing.posts.map(renderItem).join("\n")}
</channel>
</rss>
`;
}
