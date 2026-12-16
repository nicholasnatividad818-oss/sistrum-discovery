import { settings } from "../../../../lib/env";
import { server } from "../../../../lib/supabase/server";
import { parseEmail, validPost, reply } from "../../../../lib/auth/validation";
export async function POST(request: Request) {
  const { site } = settings();
  if (!validPost(request, site)) return reply(403);
  const email = await parseEmail(request);
  if (!email) return reply(422);
  const client = await server();
  const { error } = await client.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: site + "/auth/callback",
      shouldCreateUser: true,
    },
  });
  if (error?.status === 429) return reply(429);
  if (error && (!error.status || error.status >= 500)) return reply(503);
  return reply(202);
}
