import { seed, colors } from "../../config/discovery";
import { artist } from "./validation";
import { candidates } from "./eligibility";
import { ProviderError, type PickTrack, type Read } from "./types";
export async function resolveSeed(read: Read) {
  const profile = artist.safeParse(await read("/resolve", { url: seed })).data;
  if (!profile || profile.permalink_url !== seed) throw new ProviderError(502);
  return profile;
}
const list = { limit: "40", linked_partitioning: "true", access: "playable" };
export async function discover(read: Read, embed = false, date = new Date()) {
  const profile = await resolveSeed(read);
  const catalog = candidates(
    await read("/users/" + profile.urn + "/tracks", list),
    embed,
  ).filter((t) => t.artistUrn === profile.urn);
  if (!catalog.length) return [];
  const day = Number(
    date
      .toLocaleDateString("sv-SE", { timeZone: "America/Los_Angeles" })
      .replaceAll("-", ""),
  );
  const first = catalog[day % catalog.length];
  const picks: PickTrack[] = [first];
  function add(data: unknown, until: number) {
    const pool = candidates(data, embed);
    for (let i = 0; i < pool.length && picks.length < until; i++) {
      const p = pool[(day + i) % pool.length];
      if (
        !picks.some(
          (x) =>
            x.urn === p.urn ||
            x.artistUrn === p.artistUrn ||
            x.profile === p.profile,
        )
      )
        picks.push({ ...p, color: colors[picks.length] });
    }
  }
  try {
    add(await read("/tracks/" + first.urn + "/related", list), 3);
  } catch (e) {
    if (!(e instanceof ProviderError && e.status === 404)) throw e;
  }
  add(await read("/tracks", { ...list, q: "experimental electronic" }), 4);
  add(
    await read("/tracks", {
      ...list,
      q: ["ambient", "breakbeat", "deep house", "alternative"][day % 4],
    }),
    5,
  );
  return picks.length === 5 ? picks : [];
}
