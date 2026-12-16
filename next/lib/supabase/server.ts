import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { settings } from "../env";
export function options(site: string) {
  return {
    httpOnly: true,
    secure: site.startsWith("https:"),
    sameSite: "lax" as const,
    path: "/",
  };
}
export async function server(readonly = false) {
  const jar = await cookies();
  const { url, key, site } = settings();
  return createServerClient(url, key, {
    cookieOptions: options(site),
    cookies: {
      getAll: () => jar.getAll(),
      setAll(changes) {
        if (!readonly)
          for (const { name, value, options: opts } of changes)
            jar.set(name, value, { ...opts, ...options(site) });
      },
    },
  });
}
