import test from "node:test";
import assert from "node:assert/strict";
import { validPost, parseEmail, callbackCode } from "../lib/auth/validation";
const site = "http://localhost:3000";
function req(body: string, origin = site) {
  return new Request(site + "/api/auth/link", {
    method: "POST",
    body,
    headers: { origin, "content-type": "application/json" },
  });
}
test("accepts a single valid email and rejects malformed or oversized input", async () => {
  assert.equal(
    await parseEmail(req('{"email":"fan@example.com"}')),
    "fan@example.com",
  );
  for (const body of [
    "{",
    "{}",
    '{"email":"bad"}',
    '{"email":"fan@example.com","next":"/"}',
    " ".repeat(1025) + '{"email":"fan@example.com"}',
  ])
    assert.ok(!(await parseEmail(req(body))));
});
test("only same-origin JSON mutations and well-formed codes", () => {
  assert.ok(validPost(req("{}"), site));
  assert.ok(!validPost(req("{}", "https://example.org"), site));
  assert.ok(!validPost(new Request(site), site));
  assert.ok(!callbackCode.safeParse("").success);
  assert.ok(callbackCode.safeParse(crypto.randomUUID()).success);
});
