import assert from "node:assert/strict";
import { test } from "node:test";
import { publicBase, renderOpml } from "./opml";

test("accepts an https site and local http only", () => {
  assert.equal(publicBase("https://riff.apps.grok.bot"), "https://riff.apps.grok.bot");
  assert.equal(publicBase("http://127.0.0.1:3847"), "http://127.0.0.1:3847");
  assert.equal(publicBase("http://192.168.1.20:3847"), "http://192.168.1.20:3847");
  assert.equal(publicBase("http://10.0.0.5:3847"), "http://10.0.0.5:3847");
  assert.equal(publicBase("http://riff.lan:3847"), "http://riff.lan:3847");
  assert.equal(publicBase("http://example.com"), null);
  const previous = process.env.CURSOR_APP_ID;
  process.env.CURSOR_APP_ID = "published";
  try {
    assert.equal(publicBase("http://192.168.1.20:3847"), null);
    assert.equal(publicBase("https://10.0.0.5"), null);
    assert.equal(publicBase("https://riff.apps.grok.bot"), "https://riff.apps.grok.bot");
  } finally {
    if (previous === undefined) delete process.env.CURSOR_APP_ID;
    else process.env.CURSOR_APP_ID = previous;
  }
  assert.equal(publicBase("javascript:alert(1)"), null);
  assert.equal(publicBase("https://user:pass@riff.apps.grok.bot"), null);
  assert.equal(publicBase("https://riff.apps.grok.bot/opml"), null);
});

test("lists each subreddit as an absolute feed", () => {
  const xml = renderOpml(["MUD", "roguelikes"], "https://riff.apps.grok.bot");
  assert.match(xml, /<opml version="2.0">/);
  assert.match(
    xml,
    /xmlUrl="https:\/\/riff\.apps\.grok\.bot\/r\/MUD\.rss"/,
  );
  assert.match(
    xml,
    /xmlUrl="https:\/\/riff\.apps\.grok\.bot\/r\/roguelikes\.rss"/,
  );
  assert.match(xml, /htmlUrl="https:\/\/www\.reddit\.com\/r\/MUD\/"/);
  assert.equal(xml.includes("javascript:"), false);
});
