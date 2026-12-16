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
      <Discovery tracks={tracks} />
    </SessionGuard>
  );
}

const tracks = [
  {
    title: "Afterglow",
    artist: "Vela North",
    genre: "Liquid house",
    color: "#ff8255",
    root: 55,
    tempo: 120,
  },
  {
    title: "Glass Tides",
    artist: "Mori Vale",
    genre: "Downtempo",
    color: "#70e3d1",
    root: 65.406,
    tempo: 90,
  },
  {
    title: "Nocturne 03",
    artist: "Cobalt Fern",
    genre: "Breakbeat",
    color: "#ab97ff",
    root: 49,
    tempo: 140,
  },
  {
    title: "Low Orbit",
    artist: "Aster District",
    genre: "Leftfield bass",
    color: "#e7ed74",
    root: 41.203,
    tempo: 110,
  },
  {
    title: "Soft Static",
    artist: "Lumi Sora",
    genre: "Ambient dub",
    color: "#fc88bc",
    root: 73.416,
    tempo: 80,
  },
];
