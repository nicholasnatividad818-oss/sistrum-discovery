import { z } from "zod";
import { challenge, nonce, matches } from "./pkce";
import { exchange, type Store, type Tokens } from "./token";
import { ProviderError, type Credentials } from "./types";

export const flowCookie = "sistrum-sc-flow";
export const linkCookie = "sistrum-sc-link";
export const linkTTL = 8 * 3600;
export const callbackPath = "/auth/soundcloud/callback";
export const cookieOptions = (site: string, maxAge: number) => ({
  path: "/",
  secure: site.startsWith("https:"),
  sameSite: "lax" as const,
  httpOnly: true,
  maxAge,
});
export async function forget(
  store: Store,
  type: "flow" | "link",
  handle?: string,
) {
  if (!handle || !matches(handle, handle)) return;
  const key = "sc:" + type + ":" + challenge(handle);
  for (let n = 0; n < 3; n++) {
    const raw = await store.read(key);
    if (!raw || (await store.swap(key, raw, null, 1))) return;
  }
  throw new ProviderError(503);
}
const profileSchema = z.object({
  urn: z.string().regex(/^soundcloud:users:[0-9]+$/),
  username: z.string().trim().min(1).max(150),
});
type Link = {
  owner: string;
  client: string;
  tokens: Tokens;
  urn: string;
  until: number;
};
export function oauth(
  credentials: Credentials,
  site: string,
  store: Store,
  send = fetch,
) {
  const redirect = site + callbackPath;
  async function me(access: string) {
    const r = await send("https://api.soundcloud.com/me", {
      headers: { Authorization: "OAuth " + access, Accept: "application/json" },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok)
      throw new ProviderError(
        r.status === 401 ? 401 : r.status === 429 ? 429 : 502,
      );
    return profileSchema.parse(await r.json());
  }
  async function start(owner: string) {
    const handle = nonce(),
      state = nonce(),
      verifier = nonce();
    const raw = JSON.stringify({
      owner,
      state,
      verifier,
      redirect,
      client: credentials.id,
    });
    if (!(await store.swap("sc:flow:" + challenge(handle), null, raw, 600)))
      throw new ProviderError(503);
    const params = new URLSearchParams({
      client_id: credentials.id,
      redirect_uri: redirect,
      response_type: "code",
      state,
      code_challenge: challenge(verifier),
      code_challenge_method: "S256",
    });
    return { handle, url: "https://secure.soundcloud.com/authorize?" + params };
  }
  async function finish(
    owner: string,
    handle: string,
    params: URLSearchParams,
  ) {
    if (!matches(handle, handle)) throw new ProviderError(400);
    const key = "sc:flow:" + challenge(handle),
      raw = await store.read(key);
    if (!raw) throw new ProviderError(400);
    const flow = JSON.parse(raw);
    if (
      flow.owner !== owner ||
      flow.client !== credentials.id ||
      flow.redirect !== redirect ||
      params.getAll("state").length !== 1 ||
      !matches(params.get("state") || "", flow.state)
    )
      throw new ProviderError(400);
    if (!(await store.swap(key, raw, null, 1))) throw new ProviderError(400);
    const code = params.get("code");
    if (
      params.has("error") ||
      !code ||
      code.length > 2048 ||
      params.getAll("code").length !== 1
    )
      throw new ProviderError(400);
    const tokens = await exchange(
      credentials,
      {
        grant_type: "authorization_code",
        code,
        code_verifier: flow.verifier,
        redirect_uri: redirect,
      },
      send,
    );
    const profile = await me(tokens.access);
    const id = nonce();
    const link: Link = {
      owner,
      client: credentials.id,
      tokens,
      urn: profile.urn,
      until: Date.now() + linkTTL * 1000,
    };
    if (
      !(await store.swap(
        "sc:link:" + challenge(id),
        null,
        JSON.stringify(link),
        linkTTL,
      ))
    )
      throw new ProviderError(503);
    return id;
  }
  async function status(owner: string, handle: string) {
    if (!matches(handle, handle)) return null;
    const key = "sc:link:" + challenge(handle);
    const raw = await store.read(key);
    if (!raw) return null;
    if (raw.startsWith("busy:")) throw new ProviderError(503);
    const link: Link = JSON.parse(raw);
    if (
      link.owner !== owner ||
      link.client !== credentials.id ||
      link.until <= Date.now()
    )
      return null;
    const check = async () => {
      const profile = await me(link.tokens.access);
      if (profile.urn !== link.urn) throw new ProviderError(403);
      return profile;
    };
    if (link.tokens.expires > Date.now()) {
      try {
        return await check();
      } catch (e) {
        if (!(e instanceof ProviderError && e.status === 401)) throw e;
      }
    }
    const lock = "busy:" + nonce();
    if (!(await store.swap(key, raw, lock, 30))) throw new ProviderError(503);
    try {
      if (!link.tokens.refresh) return null;
      link.tokens = await exchange(
        credentials,
        { grant_type: "refresh_token", refresh_token: link.tokens.refresh },
        send,
      );
      const profile = await check();
      const ttl = Math.floor((link.until - Date.now()) / 1000);
      if (ttl <= 0 || !(await store.swap(key, lock, JSON.stringify(link), ttl)))
        return null;
      return profile;
    } finally {
      await store.swap(key, lock, null, 1);
    }
  }
  return { start, finish, status };
}
