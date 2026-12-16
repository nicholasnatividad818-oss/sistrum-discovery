import {
  approvedEmbeds,
  verifiedIndependentArtists,
  colors,
} from "../../config/discovery";
import { song, items } from "./validation";
import type { PickTrack } from "./types";
export function eligible(
  input: unknown,
  embed = false,
  allowed = approvedEmbeds,
): PickTrack | null {
  const t = song.safeParse(input).data;
  if (
    !t ||
    !t.permalink_url.startsWith(t.user.permalink_url + "/") ||
    (t.policy && t.policy !== "ALLOW")
  )
    return null;
  return {
    urn: t.urn,
    artistUrn: t.user.urn,
    title: t.title,
    artist: t.user.username,
    genre: t.genre?.trim().slice(0, 60) || "Music",
    color: colors[0],
    url: t.permalink_url,
    profile: t.user.permalink_url,
    independent: verifiedIndependentArtists.includes(t.user.urn),
    embed: embed && allowed.includes(t.urn) && t.embeddable_by === "all",
  };
}
export function candidates(data: unknown, embed: boolean) {
  return items(data)
    .map((t) => eligible(t, embed))
    .filter((t): t is PickTrack => Boolean(t));
}
