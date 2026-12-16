import { soundcloudSettings } from "../../lib/env";
import DiscoveryQueue from "../../components/DiscoveryQueue";
import { demoTracks } from "../../fixtures/tracks";
import { redirect } from "next/navigation";
import { verifiedUser } from "../../lib/auth/require-user";
import SessionGuard from "../../components/SessionGuard";
import Discovery from "../../components/Discovery";
export const dynamic = "force-dynamic";
export default async function Discover() {
  const user = await verifiedUser(true);
  if (!user) redirect("/login");
  return (
    <SessionGuard owner={user.id}>
      {soundcloudSettings().enabled ? (
        <DiscoveryQueue />
      ) : (
        <Discovery tracks={demoTracks} />
      )}
    </SessionGuard>
  );
}
