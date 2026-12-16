import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
test(
  "all SoundCloud endpoints require a session, even if disabled",
  { skip: process.env.TEST_ROUTES !== "1", timeout: 30000 },
  async (t) => {
    const base = "http://127.0.0.1:39872";
    const child = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        "39872",
      ],
      {
        env: {
          ...process.env,
          NEXT_TELEMETRY_DISABLED: "1",
          NEXT_PUBLIC_SITE_URL: base,
          NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:39873",
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
          SOUNDCLOUD_DISCOVERY_ENABLED: "false",
        },
        stdio: "ignore",
      },
    );
    t.after(() => {
      child.kill();
    });
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(base + "/login")).ok) break;
      } catch {}
      await wait(150);
    }
    assert.equal(child.exitCode, null);
    for (const p of [
      "health",
      "discover",
      "resolve",
      "tracks/soundcloud:tracks:1",
      "related/soundcloud:tracks:1",
    ]) {
      const r = await fetch(base + "/api/soundcloud/" + p);
      assert.equal(r.status, 401, p);
      assert.match(r.headers.get("cache-control")!, /no-store/);
    }
  },
);
