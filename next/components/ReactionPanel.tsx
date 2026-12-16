import { Flame, Orbit, Snowflake, Repeat2 } from "lucide-react";
export function clock(t: number) {
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
}
export const feelings = ["Heat", "Intrigue", "Chills", "Replay"];
export default function ReactionPanel({
  time,
  playing,
  mark,
}: {
  time: number;
  playing: boolean;
  mark: (k: number, t: number) => void;
}) {
  return (
    <>
      <h3 className="mt-4">Drop Detector · {clock(time)}</h3>
      <p className="muted text-sm">
        {playing
          ? "Tap to mark this moment."
          : "Play the track to mark a moment."}
      </p>
      <div className="grid grid-cols-4 gap-2 mt-4">
        {[Flame, Orbit, Snowflake, Repeat2].map((Icon, i) => (
          <button
            className="feel"
            key={i}
            disabled={!playing}
            onClick={() => mark(i, time)}
          >
            <Icon />
            {feelings[i]}
          </button>
        ))}
      </div>
    </>
  );
}
