import assert from "node:assert/strict";
import { test } from "node:test";
import { renderRss } from "./rss";
import type { Listing } from "./types";

test("escapes titles and keeps description html inside cdata", () => {
  const listing: Listing = {
    ok: true,
    etag: '"abc"',
    subs: [
      {
        requested: "mud",
        name: "MUD",
        description: "Text games.",
        subscribers: 10,
        over18: false,
        missing: false,
        failed: false,
      },
    ],
    posts: [
      {
        id: "abc123",
        title: 'Tom & <Jerry>',
        author: "ada",
        createdAt: "2026-12-12T06:16:08.000Z",
        subreddit: "MUD",
        permalink: "https://www.reddit.com/r/MUD/comments/abc123/",
        html: "<p>Hello</p><p>]]></p>",
      },
    ],
  };

  const xml = renderRss(listing, "/r/MUD.rss");
  assert.match(xml, /<title>r\/MUD<\/title>/);
  assert.match(xml, /Tom &amp; &lt;Jerry&gt;/);
  assert.equal(xml.includes("<Jerry>"), false);
  assert.match(xml, /\]\]\]\]><!\[CDATA\[>/);
  assert.match(xml, /<dc:creator>ada<\/dc:creator>/);
  assert.match(xml, /<guid isPermaLink="true">https:\/\/www\.reddit\.com\/r\/MUD\/comments\/abc123\/<\/guid>/);
});
