import { cookies } from "next/headers";
import {
  forget,
  linkCookie,
  flowCookie,
} from "../../../../lib/soundcloud/oauth";
import { vault } from "../../../../lib/soundcloud/token";
import { settings } from "../../../../lib/env";
import { server } from "../../../../lib/supabase/server";
import { validPost, reply } from "../../../../lib/auth/validation";
export async function POST(request: Request) {
  if (!validPost(request, settings().site)) return reply(403);
  const jar = await cookies();
  const link = jar.get(linkCookie)?.value,
    flow = jar.get(flowCookie)?.value;
  jar.delete(linkCookie);
  jar.delete(flowCookie);
  if (link || flow) {
    try {
      await Promise.all([
        forget(vault(), "link", link),
        forget(vault(), "flow", flow),
      ]);
    } catch {
      /* Expiry bounds orphaned records. Never block Supabase logout. */
    }
  }
  const client = await server();
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) return reply(503);
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "private, no-store" },
  });
}
