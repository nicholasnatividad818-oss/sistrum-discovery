import { cookies } from "next/headers";
import { settings, soundcloudSettings } from "../../../../lib/env";
import { verifiedUser } from "../../../../lib/auth/require-user";
import { validPost, reply } from "../../../../lib/auth/validation";
import {
  flowCookie,
  linkCookie,
  cookieOptions,
  forget,
  oauth,
} from "../../../../lib/soundcloud/oauth";
import { vault } from "../../../../lib/soundcloud/token";
import { permit } from "../../../../lib/soundcloud/rate-limit";
async function handle(request: Request) {
  try {
    const { site } = settings();
    if (request.method !== "GET" && !validPost(request, site))
      return reply(403);
    const user = await verifiedUser();
    if (!user) return reply(401);
    if (!permit("oauth:" + user.id)) return reply(429);
    const jar = await cookies();
    const link = jar.get(linkCookie)?.value;
    const flow = jar.get(flowCookie)?.value;
    if (request.method === "DELETE") {
      await forget(vault(), "flow", flow);
      await forget(vault(), "link", link);
      jar.delete(flowCookie);
      jar.delete(linkCookie);
      return reply(200, { status: "disconnected" });
    }
    const { credentials } = soundcloudSettings();
    if (!credentials || process.env.SOUNDCLOUD_OAUTH_ENABLED !== "true")
      return reply(request.method === "GET" ? 200 : 503, {
        status: "disabled",
      });
    const client = oauth(credentials, site, vault());
    if (request.method === "GET") {
      const profile = link ? await client.status(user.id, link) : null;
      return reply(
        200,
        profile
          ? { status: "connected", username: profile.username }
          : { status: "disconnected" },
      );
    }
    await forget(vault(), "flow", flow);
    const result = await client.start(user.id);
    jar.set(flowCookie, result.handle, cookieOptions(site, 600));
    return reply(200, { url: result.url });
  } catch {
    return reply(503, { status: "unavailable" });
  }
}
export { handle as GET, handle as POST, handle as DELETE };
