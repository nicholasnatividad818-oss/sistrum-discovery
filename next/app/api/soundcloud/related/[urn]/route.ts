import { run } from "../../../../../lib/soundcloud/client";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ urn: string }> },
) {
  return run("related", (await params).urn);
}
