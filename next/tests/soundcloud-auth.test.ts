import test from "node:test";
import assert from "node:assert/strict";
import { tokenManager } from "../lib/soundcloud/token";
test("concurrent calls share a grant and rotate on invalidation", async () => {
  const bodies: string[] = [];
  const auth = tokenManager(
    { id: "id", secret: "secret" },
    async (url, init) => {
      assert.equal(url, "https://secure.soundcloud.com/oauth/token");
      assert.equal(
        new Headers(init?.headers).get("Authorization"),
        "Basic " + Buffer.from("id:secret").toString("base64"),
      );
      bodies.push(String(init?.body));
      return Response.json({
        access_token: "test" + bodies.length,
        refresh_token: "refresh",
        expires_in: 3600,
      });
    },
  );
  assert.deepEqual(await Promise.all([auth(), auth(), auth()]), [
    "test1",
    "test1",
    "test1",
  ]);
  assert.equal(await auth("test1"), "test2");
  assert.deepEqual(bodies, [
    "grant_type=client_credentials",
    "grant_type=refresh_token&refresh_token=refresh",
  ]);
});
