import { verifiedUser } from "../../../lib/auth/require-user";
import { reply } from "../../../lib/auth/validation";
export async function GET() {
  try {
    const user = await verifiedUser();
    return user ? reply(200, user) : reply(401);
  } catch {
    return reply(503);
  }
}
