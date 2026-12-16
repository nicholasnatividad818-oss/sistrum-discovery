import { settings } from "../../../../lib/env";
import { server } from "../../../../lib/supabase/server";
import { validPost, reply } from "../../../../lib/auth/validation";
export async function POST(request: Request) {
  if (!validPost(request, settings().site)) return reply(403);
  const client = await server();
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) return reply(503);
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "private, no-store" },
  });
}
