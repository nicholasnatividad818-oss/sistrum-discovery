import "server-only";
import { server } from "../supabase/server";
export async function verifiedUser(readonly = false) {
  const supabase = await server(readonly);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user || user.is_anonymous || !user.email_confirmed_at)
    return null;
  return { id: user.id };
}
