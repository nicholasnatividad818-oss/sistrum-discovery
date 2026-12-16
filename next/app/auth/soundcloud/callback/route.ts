import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { settings, soundcloudSettings } from "../../../../lib/env";
import { verifiedUser } from "../../../../lib/auth/require-user";
import {
  linkCookie,
  flowCookie,
  cookieOptions,
  linkTTL,
  oauth,
  forget,
} from "../../../../lib/soundcloud/oauth";
import { vault } from "../../../../lib/soundcloud/token";
export async function GET(request: Request) {
  const { site } = settings();
  const redirect = (path: string) =>
    NextResponse.redirect(site + path, {
      status: 303,
      headers: {
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  const failed = () => redirect("/discover?soundcloud=failed");
  try {
    const user = await verifiedUser();
    if (!user) return redirect("/login");
    const { credentials } = soundcloudSettings();
    const jar = await cookies();
    const flow = jar.get(flowCookie)?.value;
    if (
      !credentials ||
      !flow ||
      process.env.SOUNDCLOUD_OAUTH_ENABLED !== "true"
    )
      return failed();
    const handle = await oauth(credentials, site, vault()).finish(
      user.id,
      flow,
      new URL(request.url).searchParams,
    );
    await forget(vault(), "link", jar.get(linkCookie)?.value);
    jar.delete(flowCookie);
    jar.set(linkCookie, handle, cookieOptions(site, linkTTL));
    return redirect("/discover");
  } catch {
    return failed();
  }
}
