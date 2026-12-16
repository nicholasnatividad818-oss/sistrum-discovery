import { run } from "../../../../lib/soundcloud/client";
export function GET() {
  return run("discover");
}
