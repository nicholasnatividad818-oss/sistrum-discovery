import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { createHash } from "node:crypto";
// Run after npm run build. No production credentials or external messages.
test(
  "Next HTTP session lifecycle with local Supabase Auth responses",
  { skip: process.env.TEST_ROUTES !== "1", timeout: 45000 },
  async (t) => {
    const user = {
      id: crypto.randomUUID(),
      email: "tester@example.invalid",
      email_confirmed_at: new Date().toISOString(),
      aud: "authenticated",
      role: "authenticated",
    };
    let challenge = "",
      redirect = "",
      active = false;
    const fixture = createServer(async (req, res) => {
      const url = new URL(req.url!, "http://localhost");
      let raw = "";
      for await (const part of req) raw += part;
      const body = JSON.parse(raw || "{}");
      const send = (data: object, status = 200) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(data));
      };
      if (url.pathname === "/auth/v1/otp") {
        challenge = body.code_challenge;
        redirect = url.searchParams.get("redirect_to") || "";
        return send({});
      }
      if (
        url.pathname === "/auth/v1/token" &&
        body.auth_code === "local-pass" &&
        challenge &&
        createHash("sha256").update(body.code_verifier).digest("base64url") ===
          challenge
      ) {
        active = true;
        challenge = "";
        return send({
          access_token: "fixture-session",
          refresh_token: "fixture-refresh",
          token_type: "bearer",
          expires_in: 3600,
          user,
        });
      }
      if (active && req.headers.authorization === "Bearer fixture-session") {
        if (url.pathname === "/auth/v1/user") return send(user);
        if (url.pathname === "/auth/v1/logout") {
          active = false;
          return send({});
        }
      }
      return send({ message: "invalid session" }, 401);
    });
    fixture.listen(0, "127.0.0.1");
    await once(fixture, "listening");
    t.after(() => fixture.close());
    const port = (fixture.address() as { port: number }).port;
    const base = "http://127.0.0.1:39871";
    const child = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        "39871",
      ],
      {
        env: {
          ...process.env,
          SOUNDCLOUD_OAUTH_ENABLED: "true",
          SOUNDCLOUD_CLIENT_ID: "local-fixture",
          SOUNDCLOUD_CLIENT_SECRET: "fixture-secret",
          SOUNDCLOUD_DISCOVERY_ENABLED: "false",
          SC_REDIS_REST_URL: "",
          SC_REDIS_REST_TOKEN: "",
          SC_VAULT_KEY: "",
          NEXT_TELEMETRY_DISABLED: "1",
          NEXT_PUBLIC_SITE_URL: base,
          NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + port,
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
        },
        stdio: "ignore",
      },
    );
    t.after(() => {
      child.kill();
    });
    const cookies = new Map<string, string>();
    async function request(path: string, data?: object, origin = base) {
      const r = await fetch(base + path, {
        redirect: "manual",
        method: data ? "POST" : "GET",
        headers: {
          origin,
          "content-type": "application/json",
          cookie: [...cookies].map(([k, v]) => k + "=" + v).join("; "),
        },
        body: data ? JSON.stringify(data) : undefined,
      });
      for (const line of r.headers.getSetCookie()) {
        const [name, value] = line.split(";")[0].split("=");
        if (value) {
          assert.match(line, /HttpOnly/i);
          cookies.set(name, value);
        } else cookies.delete(name);
      }
      return r;
    }
    for (let i = 0; i < 60; i++) {
      try {
        if ((await request("/login")).ok) break;
      } catch {}
      await wait(150);
    }
    assert.equal(child.exitCode, null);
    assert.equal((await request("/api/session")).status, 401);
    const connect = "/auth/soundcloud/connect";
    assert.equal((await request(connect)).status, 401);
    assert.equal((await request(connect, {})).status, 401);
    const anon = await request("/discover");
    assert.equal(anon.status, 307);
    assert.ok(anon.headers.get("location")?.endsWith("/login"));
    assert.doesNotMatch(await anon.text(), /Vela North|<audio/);
    assert.equal(
      (await request("/api/auth/link", {}, "https://invalid.example")).status,
      403,
    );
    assert.equal((await request("/api/auth/link", {})).status, 422);
    assert.equal(
      (await request("/auth/callback?error=expired")).headers.get("location"),
      base + "/auth/error",
    );
    const link = await request("/api/auth/link", { email: user.email });
    assert.equal(link.status, 202);
    assert.ok(challenge);
    assert.equal(redirect, base + "/auth/callback");
    const result = await request(
      "/auth/callback?code=local-pass&next=https://example.org",
    );
    assert.equal(result.headers.get("location"), base + "/discover");
    const session = await request("/api/session");
    assert.equal(session.status, 200);
    assert.match(session.headers.get("cache-control")!, /no-store/);
    assert.deepEqual(await session.json(), { id: user.id });
    assert.equal(
      (await request(connect, {}, "https://other.invalid")).status,
      403,
    );
    assert.equal(
      (await (await request(connect)).json()).status,
      "disconnected",
    );
    const start = await request(connect, {});
    assert.equal(start.status, 200);
    const url = new URL((await start.json()).url);
    assert.equal(url.origin, "https://secure.soundcloud.com");
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.equal(
      url.searchParams.get("redirect_uri"),
      base + "/auth/soundcloud/callback",
    );
    assert.ok(!url.href.includes("fixture-secret"));
    assert.ok(cookies.has("sistrum-sc-flow"));
    const bad = await request(
      "/auth/soundcloud/callback?code=unused&state=bad",
    );
    assert.equal(
      bad.headers.get("location"),
      base + "/discover?soundcloud=failed",
    );
    const denied = await request(
      "/auth/soundcloud/callback?error=access_denied&state=" +
        url.searchParams.get("state"),
    );
    assert.equal(
      denied.headers.get("location"),
      base + "/discover?soundcloud=failed",
    );
    const page = await request("/discover");
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Vela North/);
    assert.equal((await request("/api/auth/logout", {})).status, 204);
    assert.ok(!cookies.has("sistrum-sc-flow"));
    assert.equal(active, false);
    assert.equal((await request("/api/session")).status, 401);
  },
);
