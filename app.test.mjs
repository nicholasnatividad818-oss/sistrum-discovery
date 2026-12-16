import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { app } from "./server.mjs";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
test("listener journey with simulated widget events and real HTTP + SQLite", async (t) => {
  const server = app(":memory:").listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  const html = await (await fetch(origin)).text();
  const api = origin + "/api/reactions";
  let cookie = "";
  const request = async (path, options = {}) => {
    const res = await fetch(origin + path, {
      ...options,
      headers: { ...options.headers, cookie, origin },
    });
    cookie = res.headers.get("set-cookie").split(";")[0];
    return res;
  };
  const dom = new JSDOM(html, { url: origin, runScripts: "outside-only" });
  const w = dom.window;
  t.after(() => w.close());
  w.fetch = request;
  const handlers = {};
  w.SC = {
    Widget: Object.assign(
      () => ({
        bind: (e, fn) => (handlers[e] = fn),
        unbind: (e) => delete handlers[e],
      }),
      {
        Events: {
          READY: "ready",
          PLAY_PROGRESS: "time",
          SEEK: "seek",
          ERROR: "error",
        },
      },
    ),
  };
  dom.reconfigure({ url: "http://127.0.0.1:4173" });
  w.eval(w.document.querySelector("script[type=module]").textContent);
  const button = (name) =>
    [...w.document.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === name,
    );
  async function until(fn) {
    for (let i = 0; i < 100; i++) {
      if (fn()) return;
      await wait(10);
    }
    assert.fail(w.document.body.textContent.slice(0, 500));
  }
  const urls = new Set();
  for (let i = 0; i < 5; i++) {
    await until(
      () =>
        handlers.time &&
        w.document.querySelector("iframe") &&
        !urls.has(w.document.querySelector("iframe").src),
    );
    urls.add(w.document.querySelector("iframe").src);
    assert.ok(button("Heat").disabled);
    handlers.time({ currentPosition: 15432 + i });
    await until(() => !button("Heat").disabled);
    button("Heat").click();
    await until(
      () => w.document.querySelector(".tags") && !button("Heat").disabled,
    );
    button(i === 4 ? "Finish session" : "Next track").click();
  }
  await until(() => w.document.body.textContent.includes("5 saved moments"));
  button("History").click();
  await until(() => w.document.querySelectorAll(".record").length === 5);
  const read = async () => await (await request("/api/reactions")).json();
  const rows = await read();
  assert.equal(rows.length, 5);
  assert.equal(rows[0].ms, 15436);
  assert.deepEqual(await (await fetch(api)).json(), []);
  const post = (data) =>
    request("/api/reactions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
  assert.equal((await post(rows[0])).status, 200);
  assert.equal((await read()).length, 5);
  assert.equal((await post({ ...rows[0], ms: -1 })).status, 422);
  assert.equal((await fetch(api, { method: "POST" })).status, 403);
});
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import tracks from "./tracks.json" with { type: "json" };
test("fresh server restores saved moments from a file", async (t) => {
  const dir = mkdtempSync(tmpdir() + "/sistrum-");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  async function start() {
    const server = app(dir + "/test.sqlite").listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());
    return { server, origin: "http://127.0.0.1:" + server.address().port };
  }
  const { server, origin } = await start();
  const res = await fetch(origin + "/api/reactions", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({
      id: crypto.randomUUID(),
      kind: "Chills",
      ms: 42000,
      track: tracks[0].id,
    }),
  });
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie").split(";")[0];
  server.close();
  await once(server, "close");
  const next = await start();
  const data = await (
    await fetch(next.origin + "/api/reactions", { headers: { cookie } })
  ).json();
  assert.equal(data[0].kind, "Chills");
});
