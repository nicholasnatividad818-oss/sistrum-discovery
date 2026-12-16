import test from "node:test";
import assert from "node:assert/strict";
import { validSession } from "../lib/supabase/client";
test("session guard checks server identity, rejecting a different signed-in account", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ id: "bob" }));
  assert.equal(await validSession("bob"), true);
  assert.equal(await validSession("alice"), false);
});
