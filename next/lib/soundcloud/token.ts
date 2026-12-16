import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { challenge, nonce } from "./pkce";
import { ProviderError, type Credentials } from "./types";

type Grant =
  | { grant_type: "client_credentials" }
  | { grant_type: "refresh_token"; refresh_token: string }
  | {
      grant_type: "authorization_code";
      code: string;
      code_verifier: string;
      redirect_uri: string;
    };
export type Tokens = { access: string; refresh?: string; expires: number };
export async function exchange(
  { id, secret }: Credentials,
  grant: Grant,
  send = fetch,
): Promise<Tokens> {
  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
  };
  const body = new URLSearchParams(grant);
  if (grant.grant_type === "client_credentials")
    headers.Authorization =
      "Basic " + Buffer.from(id + ":" + secret).toString("base64");
  else {
    body.set("client_id", id);
    body.set("client_secret", secret);
  }
  const r = await send("https://secure.soundcloud.com/oauth/token", {
    method: "POST",
    headers,
    body,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok)
    throw new ProviderError(
      r.status === 429 ? 429 : r.status === 400 ? 400 : 502,
    );
  const data = z
    .object({
      access_token: z.string().min(1),
      refresh_token: z.string().min(1).optional(),
      expires_in: z.number().positive(),
    })
    .safeParse(await r.json());
  if (!data.success) throw new ProviderError(502);
  return {
    access: data.data.access_token,
    refresh: data.data.refresh_token,
    expires: Date.now() + Math.max(1, data.data.expires_in - 60) * 1000,
  };
}

// Compare-and-set makes consuming a single-use refresh token atomic across workers.
export type Store = {
  read: (key: string) => Promise<string | null>;
  swap: (
    key: string,
    expected: string | null,
    value: string | null,
    seconds: number,
  ) => Promise<boolean>;
};
export function memoryStore(): Store {
  const map = new Map<string, { value: string; until: number }>();
  function read(key: string) {
    const entry = map.get(key);
    if (entry && entry.until <= Date.now()) map.delete(key);
    return map.get(key)?.value ?? null;
  }
  return {
    async read(key) {
      return read(key);
    },
    async swap(key, expected, value, seconds) {
      if (read(key) !== expected) return false;
      if (value === null) map.delete(key);
      else {
        if (map.size >= 5000) {
          for (const k of map.keys()) read(k);
          if (map.size >= 5000 && !map.has(key)) throw new ProviderError(503);
        }
        map.set(key, { value, until: Date.now() + seconds * 1000 });
      }
      return true;
    },
  };
}
const lua = `local old=redis.call('GET',KEYS[1]) or ''
if old~=ARGV[1] then return 0 end
if ARGV[2]=='' then redis.call('DEL',KEYS[1]) else redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]) end
return 1`;
export function redisStore(
  endpoint: string,
  bearer: string,
  keyHex: string,
  send = fetch,
): Store {
  if (
    !/^https:\/\//.test(endpoint) ||
    !bearer ||
    !/^([a-fA-F0-9]{64})$/.test(keyHex)
  )
    throw new ProviderError(503);
  const key = Buffer.from(keyHex, "hex");
  // Deterministic lookup uses a random envelope retained only until the CAS operation.
  async function command(args: string[]) {
    const r = await send(endpoint, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + bearer,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) throw new ProviderError(503);
    const data = await r.json();
    if (data.error || !("result" in data)) throw new ProviderError(503);
    return data.result;
  }
  function seal(name: string, value: string) {
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(name));
    return Buffer.concat([
      iv,
      cipher.update(value, "utf8"),
      cipher.final(),
      cipher.getAuthTag(),
    ]).toString("base64url");
  }
  async function load(name: string) {
    const raw = await command(["GET", name]);
    if (raw === null) return { raw: "", value: null };
    const b = Buffer.from(raw, "base64url"),
      cipher = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
    cipher.setAAD(Buffer.from(name));
    cipher.setAuthTag(b.subarray(-16));
    return {
      raw,
      value: Buffer.concat([
        cipher.update(b.subarray(12, -16)),
        cipher.final(),
      ]).toString(),
    };
  }
  return {
    async read(name) {
      return (await load(name)).value;
    },
    async swap(name, expected, value, seconds) {
      const old = await load(name);
      if (old.value !== expected) return false;
      return (
        (await command([
          "EVAL",
          lua,
          "1",
          name,
          old.raw,
          value === null ? "" : seal(name, value),
          String(seconds),
        ])) === 1
      );
    },
  };
}
const runtime = globalThis as typeof globalThis & { sistrumVault?: Store };
export function vault() {
  if (runtime.sistrumVault) return runtime.sistrumVault;
  const {
    SC_REDIS_REST_URL: url,
    SC_REDIS_REST_TOKEN: token,
    SC_VAULT_KEY: key,
  } = process.env;
  return (runtime.sistrumVault =
    url || token || key
      ? redisStore(url || "", token || "", key || "")
      : memoryStore());
}
export function tokenManager(
  credentials: Credentials,
  send = fetch,
  store: Store = memoryStore(),
) {
  const key = "sc:app:" + challenge(credentials.id);
  async function issue(invalid?: string) {
    for (let i = 0; i < 60; i++) {
      const raw = await store.read(key);
      if (raw?.startsWith("busy:")) {
        await delay(150);
        continue;
      }
      if (raw === "blocked") throw new ProviderError(429);
      const old: Tokens | undefined = raw ? JSON.parse(raw) : undefined;
      if (old && old.access !== invalid && old.expires > Date.now())
        return old.access;
      const lease = "busy:" + nonce();
      if (!(await store.swap(key, raw, lease, 30))) continue;
      try {
        const tokens = await exchange(
          credentials,
          old?.refresh
            ? { grant_type: "refresh_token", refresh_token: old.refresh }
            : { grant_type: "client_credentials" },
          send,
        );
        if (!(await store.swap(key, lease, JSON.stringify(tokens), 86400)))
          throw new ProviderError(503);
        return tokens.access;
      } catch (e) {
        await store.swap(
          key,
          lease,
          "blocked",
          e instanceof ProviderError && e.status === 429 ? 60 : 10,
        );
        throw new ProviderError(
          e instanceof ProviderError && e.status === 429 ? 429 : 502,
        );
      }
    }
    throw new ProviderError(503);
  }
  let pending: Promise<string> | undefined;
  return (invalid?: string) =>
    (pending ??= issue(invalid).finally(() => {
      pending = undefined;
    }));
}
