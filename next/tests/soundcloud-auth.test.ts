import test from "node:test";
import assert from "node:assert/strict";
import { tokenManager, memoryStore, redisStore } from "../lib/soundcloud/token";
const credentials = { id: "client", secret: "secret+&" };
test("two workers share one grant, then rotate single-use credentials via the form", async () => {
  const store = memoryStore();
  let count = 0;
  const send: typeof fetch = async (url, init) => {
    assert.equal(url, "https://secure.soundcloud.com/oauth/token");
    const headers = new Headers(init?.headers);
    const data = Object.fromEntries(new URLSearchParams(String(init?.body)));
    if (!count) {
      assert.equal(
        headers.get("Authorization"),
        "Basic " + Buffer.from("client:secret+&").toString("base64"),
      );
      assert.deepEqual(data, { grant_type: "client_credentials" });
    } else {
      assert.equal(headers.get("Authorization"), null);
      assert.deepEqual(data, {
        grant_type: "refresh_token",
        client_id: "client",
        client_secret: "secret+&",
        refresh_token: "r" + count,
      });
    }
    count++;
    return Response.json({
      access_token: "a" + count,
      refresh_token: "r" + count,
      expires_in: 3600,
    });
  };
  const a = tokenManager(credentials, send, store),
    b = tokenManager(credentials, send, store);
  assert.deepEqual(await Promise.all([a(), a(), b()]), ["a1", "a1", "a1"]);
  assert.deepEqual(await Promise.all([a("a1"), b("a1")]), ["a2", "a2"]);
  assert.equal(await b("a2"), "a3");
  assert.equal(count, 3);
});
test("shared REST adapter encrypts values, rejects stale writes and mismatched keys", async () => {
  let value: string | null = null;
  const send: typeof fetch = async (_, init) => {
    const [cmd, , , name, old, next] = JSON.parse(String(init?.body));
    if (cmd === "GET") return Response.json({ result: value });
    assert.equal(name, "demo");
    if ((value ?? "") !== old) return Response.json({ result: 0 });
    value = next || null;
    return Response.json({ result: 1 });
  };
  const create = (char: string) =>
    redisStore("https://test.invalid", "fake", char.repeat(64), send);
  const a = create("a"),
    b = create("a");
  assert.equal(await a.swap("demo", null, "secret-token", 60), true);
  assert.ok(!String(value).includes("secret-token"));
  assert.equal(await b.read("demo"), "secret-token");
  assert.equal(await b.swap("demo", null, "replacement", 60), false);
  await assert.rejects(create("b").read("demo"));
  assert.equal(await a.swap("demo", "secret-token", null, 1), true);
  assert.equal(await b.read("demo"), null);
});
