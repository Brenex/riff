import assert from "node:assert/strict";
import { test } from "node:test";
import { plainText, renderMarkdown } from "./html";

test("markdown keeps safe links and drops scripts", () => {
  const html = renderMarkdown(
    "Hello\n\n<script>alert(1)</script>\n\n[click](javascript:alert(1))\n\n[site](https://example.com/a)",
  );
  assert.equal(html.includes("<script"), false);
  assert.equal(html.includes("javascript:"), false);
  assert.match(html, /https:\/\/example\.com\/a/);
  assert.match(html, /rel="noreferrer noopener"/);
});

test("plain text keeps link labels", () => {
  assert.equal(plainText("See [the rules](https://example.com/rules) today."), "See the rules today.");
  assert.equal(plainText("all other MU* variants"), "all other MU* variants");
});
