import { z } from "zod";
import { ProviderError, type Credentials } from "./types";
export function tokenManager({ id, secret }: Credentials, send = fetch) {
  let token = "",
    expires = 0,
    refresh = "",
    pending: Promise<string> | undefined,
    blocked = 0;
  async function issue() {
    if (Date.now() < blocked) throw new ProviderError(429);
    const body = new URLSearchParams(
      refresh
        ? { grant_type: "refresh_token", refresh_token: refresh }
        : { grant_type: "client_credentials" },
    );
    const r = await send("https://secure.soundcloud.com/oauth/token", {
      method: "POST",
      headers: {
        Authorization:
          "Basic " + Buffer.from(id + ":" + secret).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) {
      if (r.status === 400) refresh = "";
      blocked = Date.now() + (r.status === 429 ? 60000 : 10000);
      throw new ProviderError(r.status === 429 ? 429 : 502);
    }
    const data = z
      .object({
        access_token: z.string().min(1),
        expires_in: z.number().positive(),
        refresh_token: z.string().optional(),
      })
      .parse(await r.json());
    token = data.access_token;
    refresh = data.refresh_token || "";
    expires = Date.now() + Math.max(1, data.expires_in - 60) * 1000;
    return token;
  }
  return (invalid?: string) => {
    if (invalid === token) expires = 0;
    if (Date.now() < expires) return Promise.resolve(token);
    return (pending ??= issue().finally(() => {
      pending = undefined;
    }));
  };
}
