import type { PickTrack } from "../lib/soundcloud/types";
export default function ArtistCard({ track }: { track: PickTrack }) {
  return (
    <div className="mt-3">
      <a
        className="underline"
        href={track.profile}
        rel="noreferrer"
        target="_blank"
      >
        {track.artist}
      </a>
      <p className="text-sm muted mt-1">
        {track.independent
          ? "Verified independent artist"
          : "Independent status unverified"}
      </p>
      <a
        target="_blank"
        href={track.url}
        rel="noreferrer"
        className="action mt-4"
      >
        Open track on SoundCloud ↗
      </a>
    </div>
  );
}
