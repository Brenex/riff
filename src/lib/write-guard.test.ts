import assert from "node:assert/strict";
import { test } from "node:test";
import { allowsWrite } from "./write-guard";

function request(headers: Record<string, string>): Request {
  return new Request("https://riff.example/api/list", { method: "POST", headers });
}

test("writes allow same-origin and none, and refuse other sites", () => {
  assert.equal(allowsWrite(request({ "sec-fetch-site": "same-origin" })), true);
  assert.equal(allowsWrite(request({ "sec-fetch-site": "none" })), true);
  assert.equal(allowsWrite(request({ "sec-fetch-site": "cross-site" })), false);
  assert.equal(allowsWrite(request({})), false);
  assert.equal(allowsWrite(request({ origin: "null" })), false);
  assert.equal(allowsWrite(request({ origin: "https://riff.example" })), false);
  assert.equal(
    allowsWrite(request({ "sec-fetch-site": "same-origin", origin: "https://evil.example" })),
    true,
  );
});
