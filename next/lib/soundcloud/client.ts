import { tokenManager, vault } from "./token";
import { ProviderError, type Credentials, type Read } from "./types";
export function createReader(credentials: Credentials, send = fetch): Read {
  const getToken = tokenManager(
    credentials,
    send,
    send === fetch ? vault() : undefined,
  );
  let cooldown = 0;
  return async (path, params = {}) => {
    if (Date.now() < cooldown) throw new ProviderError(429);
    const url = new URL("https://api.soundcloud.com" + path);
    if (url.origin !== "https://api.soundcloud.com" || !path.startsWith("/"))
      throw new ProviderError(400);
    url.search = new URLSearchParams(params).toString();
    let token = await getToken();
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await send(url, {
        headers: {
          Authorization: "OAuth " + token,
          Accept: "application/json",
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      if (r.status === 401 && !attempt) {
        token = await getToken(token);
        continue;
      }
      if (r.status === 429) cooldown = Date.now() + 60000;
      if (!r.ok)
        throw new ProviderError([404, 429].includes(r.status) ? r.status : 502);
      return await r.json();
    }
    throw new ProviderError(502);
  };
}

import { trackUrn } from "./validation";
import { eligible, candidates } from "./eligibility";
import { discover, resolveSeed } from "./discovery";
import { permit } from "./rate-limit";
import { reply } from "../auth/validation";
let reader: Read | undefined;
export async function run(
  action: "discover" | "resolve" | "related" | "tracks" | "health",
  urn = "",
) {
  try {
    const { verifiedUser } = await import("../auth/require-user");
    const { soundcloudSettings } = await import("../env");
    const user = await verifiedUser();
    if (!user) return reply(401);
    if (!permit(user.id)) return reply(429);
    const { enabled, credentials, embed } = soundcloudSettings();
    if (!enabled || !credentials)
      return reply(action === "health" ? 200 : 503, {
        status: enabled ? "missing_credentials" : "disabled",
      });
    if (
      (action === "tracks" || action === "related") &&
      !trackUrn.safeParse(urn).success
    )
      return reply(400);
    const read = (reader ??= createReader(credentials));
    if (action === "health" || action === "resolve") {
      const profile = await resolveSeed(read);
      return reply(
        200,
        action === "health" ? { status: "connected" } : profile,
      );
    }
    if (action === "discover") {
      const tracks = await discover(read, embed);
      return tracks.length
        ? reply(200, { tracks })
        : reply(503, { status: "incomplete" });
    }
    if (action === "related")
      return reply(200, {
        tracks: candidates(
          await read("/tracks/" + urn + "/related", { limit: "20" }),
          embed,
        ),
      });
    const track = eligible(await read("/tracks/" + urn), embed);
    return track?.urn === urn ? reply(200, track) : reply(404);
  } catch (e) {
    return reply(e instanceof ProviderError ? e.status : 502, {
      status: "unavailable",
    });
  }
}
