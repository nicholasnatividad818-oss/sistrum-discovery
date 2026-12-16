import test from "node:test";
import assert from "node:assert/strict";
import { createReader } from "../lib/soundcloud/client";
import { permit } from "../lib/soundcloud/rate-limit";
test("client scopes authorization and retries only one stale token", async () => {
  let calls = 0;
  const read = createReader({ id: "id", secret: "test" }, async (url, init) => {
    if (init?.method === "POST")
      return Response.json({ access_token: "fixture", expires_in: 200 });
    assert.equal(new URL(String(url)).hostname, "api.soundcloud.com");
    assert.equal(
      new Headers(init?.headers).get("Authorization"),
      "OAuth fixture",
    );
    calls++;
    return new Response(null, { status: 401 });
  });
  await assert.rejects(read("/tracks"), { status: 502 });
  assert.equal(calls, 2);
  await assert.rejects(read("@example.org"), { status: 400 });
});
test("429 stops repeated upstream requests and per-account budget resets", async () => {
  let n = 0;
  const read = createReader({ id: "id", secret: "test" }, async (_, init) => {
    if (init?.method === "POST")
      return Response.json({ access_token: "fixture", expires_in: 200 });
    n++;
    return new Response(null, { status: 429 });
  });
  for (let i = 0; i < 2; i++)
    await assert.rejects(read("/tracks"), { status: 429 });
  assert.equal(n, 1);
  for (let i = 0; i < 20; i++) assert.ok(permit("a", 0));
  assert.equal(permit("a", 1), false);
  assert.equal(permit("b", 1), true);
  assert.equal(permit("a", 60000), true);
});
