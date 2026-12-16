import "server-only";
import { z } from "zod";
function origin(value: string | undefined) {
  const url = new URL(z.string().url().parse(value));
  if (
    url.origin !== value ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname))
    )
  )
    throw Error("Invalid application origin");
  return url.origin;
}
export function settings() {
  const runtime = (name: string) => Reflect.get(process.env, name);
  return {
    site: origin(runtime("NEXT_PUBLIC_SITE_URL")),
    url: origin(runtime("NEXT_PUBLIC_SUPABASE_URL")),
    key: z
      .string()
      .startsWith("sb_publishable_")
      .parse(runtime("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")),
  };
}

export function soundcloudSettings() {
  const id = process.env.SOUNDCLOUD_CLIENT_ID?.trim();
  const secret = process.env.SOUNDCLOUD_CLIENT_SECRET?.trim();
  return {
    enabled: process.env.SOUNDCLOUD_DISCOVERY_ENABLED === "true",
    embed: process.env.SOUNDCLOUD_EMBEDDED_PLAYBACK === "true",
    credentials: id && secret ? { id, secret } : null,
  };
}
