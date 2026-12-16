import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { settings } from "../env";
import { options } from "./server";
export async function refresh(request: NextRequest) {
  const { url, key, site } = settings();
  let response = NextResponse.next({ request });
  const client = createServerClient(url, key, {
    cookieOptions: options(site),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes, headers) {
        for (const { name, value } of changes) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options: opts } of changes)
          response.cookies.set(name, value, { ...opts, ...options(site) });
        for (const [name, value] of Object.entries(headers ?? {}))
          response.headers.set(name, value);
      },
    },
  });
  await client.auth.getUser();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
