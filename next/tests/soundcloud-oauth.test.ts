import test from "node:test";
import assert from "node:assert/strict";
import { challenge } from "../lib/soundcloud/pkce";
import { oauth, forget } from "../lib/soundcloud/oauth";
import { memoryStore } from "../lib/soundcloud/token";
const site = "http://localhost:3000";
const credentials = { id: "example-id", secret: "fixture-secret" };
test("RFC 7636 S256 example", () => {
  assert.equal(
    challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
    "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  );
});
test("callback verifies owner and state, consumes once, verifies /me, renews and unlinks", async () => {
  const store = memoryStore();
  let hash = "",
    exchanges = 0,
    renewals = 0;
  const send: typeof fetch = async (url, init) => {
    if (String(url).endsWith("/me")) {
      assert.equal(
        new Headers(init?.headers).get("Authorization"),
        "OAuth access" + renewals,
      );
      return Response.json({
        urn: "soundcloud:users:1",
        username: "Test User",
        private_email: "omit",
      });
    }
    const data = new URLSearchParams(String(init?.body));
    assert.equal(data.get("client_secret"), credentials.secret);
    assert.equal(data.get("client_id"), credentials.id);
    if (data.get("grant_type") === "authorization_code") {
      exchanges++;
      assert.equal(challenge(data.get("code_verifier")!), hash);
      assert.equal(
        data.get("redirect_uri"),
        site + "/auth/soundcloud/callback",
      );
      assert.equal(data.get("code"), "one");
    } else {
      assert.equal(data.get("refresh_token"), "r0");
      renewals++;
    }
    return Response.json({
      access_token: "access" + renewals,
      expires_in: renewals ? 3600 : 61,
      refresh_token: "r" + renewals,
    });
  };
  const client = oauth(credentials, site, store, send);
  const start = await client.start("alice"),
    url = new URL(start.url);
  hash = url.searchParams.get("code_challenge")!;
  const state = url.searchParams.get("state")!;
  const params = new URLSearchParams({ state, code: "one" });
  assert.equal(url.searchParams.get("code_verifier"), null);
  await assert.rejects(client.finish("bob", start.handle, params));
  await assert.rejects(
    client.finish(
      "alice",
      start.handle,
      new URLSearchParams({ state: "invalid", code: "one" }),
    ),
  );
  assert.equal(exchanges, 0);
  const id = await client.finish("alice", start.handle, params);
  await assert.rejects(client.finish("alice", start.handle, params));
  assert.equal(exchanges, 1);
  assert.equal(await client.status("bob", id), null);
  assert.deepEqual(await client.status("alice", id), {
    urn: "soundcloud:users:1",
    username: "Test User",
  });
  await new Promise((r) => setTimeout(r, 1050));
  assert.ok(await client.status("alice", id));
  assert.equal(renewals, 1);
  await forget(store, "link", id);
  assert.equal(await client.status("alice", id), null);
});
test("expired flow and provider denial cannot exchange a code", async (t) => {
  const client = oauth(credentials, site, memoryStore(), async () => {
    throw Error("unexpected exchange");
  });
  const a = await client.start("alice");
  const p = new URLSearchParams(new URL(a.url).searchParams);
  p.set("error", "access_denied");
  await assert.rejects(client.finish("alice", a.handle, p), { status: 400 });
  p.delete("error");
  p.set("code", "one");
  await assert.rejects(client.finish("alice", a.handle, p), { status: 400 });
  const b = await client.start("alice");
  p.set("state", new URL(b.url).searchParams.get("state")!);
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 601000);
  await assert.rejects(client.finish("alice", b.handle, p), { status: 400 });
});
