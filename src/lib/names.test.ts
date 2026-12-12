import assert from "node:assert/strict";
import { test } from "node:test";
import { feedPath, parseFeedSlug, parseLimit, parseSubreddits } from "./names";
import { allowRequest } from "./rate";

test("parses a bare subreddit, an r/ prefix, and an old rss url", () => {
  assert.deepEqual(parseSubreddits("MUD"), { ok: true, names: ["MUD"] });
  assert.deepEqual(parseSubreddits("r/mud"), { ok: true, names: ["mud"] });
  assert.deepEqual(parseSubreddits("https://www.reddit.com/r/MUD/.rss"), {
    ok: true,
    names: ["MUD"],
  });
  assert.deepEqual(parseSubreddits("MUD+roguelikes, selfhosted"), {
    ok: true,
    names: ["MUD", "roguelikes", "selfhosted"],
  });
});

test("rejects bad names and too many subreddits", () => {
  const bad = parseSubreddits("bad name!");
  assert.equal(bad.ok, false);
  const many = parseSubreddits("a+b+c+d+e+f+g+h+i");
  assert.equal(many.ok, false);
  assert.deepEqual(parseSubreddits("MUD+mud"), { ok: true, names: ["MUD"] });
});

test("feed slugs stay a single path segment", () => {
  assert.deepEqual(parseFeedSlug("MUD+roguelikes"), { ok: true, names: ["MUD", "roguelikes"] });
  assert.equal(parseFeedSlug("bad name").ok, false);
  assert.equal(parseFeedSlug("MUD,roguelikes").ok, false);
});

test("clamps the post limit and builds a stable feed path", () => {
  assert.equal(parseLimit(undefined), 25);
  assert.equal(parseLimit("10"), 10);
  assert.equal(parseLimit("400"), 40);
  assert.equal(parseLimit("nope"), 25);
  assert.equal(feedPath(["MUD"], 25), "/r/MUD.rss");
  assert.equal(feedPath(["MUD", "roguelikes"], 10), "/r/MUD+roguelikes.rss?n=10");
});

test("rate limit blocks the next request after the budget", () => {
  const key = `test-${Date.now()}-${Math.random()}`;
  for (let i = 0; i < 3; i += 1) assert.equal(allowRequest(key, 3), true);
  assert.equal(allowRequest(key, 3), false);
});
