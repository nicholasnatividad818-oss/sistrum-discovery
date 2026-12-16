import { NextRequest } from "next/server";
import { refresh } from "./lib/supabase/proxy";
export function proxy(request: NextRequest) {
  return refresh(request);
}
export const config = { matcher: ["/discover/:path*"] };
