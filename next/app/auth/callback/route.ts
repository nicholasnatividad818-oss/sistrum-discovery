import { NextResponse } from "next/server";
import { settings } from "../../../lib/env";
import { server } from "../../../lib/supabase/server";
import { callbackCode } from "../../../lib/auth/validation";
export async function GET(request: Request) {
  const { site } = settings();
  const finish = (path: string) =>
    NextResponse.redirect(site + path, {
      status: 303,
      headers: {
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  const params = new URL(request.url).searchParams;
  const code = callbackCode.safeParse(params.get("code"));
  if (
    !code.success ||
    params.getAll("code").length !== 1 ||
    params.has("error")
  )
    return finish("/auth/error");
  try {
    const client = await server();
    const { error } = await client.auth.exchangeCodeForSession(code.data);
    if (!error) {
      const {
        data: { user },
      } = await client.auth.getUser();
      if (user?.email_confirmed_at && !user.is_anonymous)
        return finish("/discover");
      await client.auth.signOut({ scope: "local" });
    }
  } catch {}
  return finish("/auth/error");
}
