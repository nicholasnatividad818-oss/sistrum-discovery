export default function TrackUnavailable({ retry }: { retry: () => void }) {
  return (
    <div role="status">
      <p>
        Playback unavailable. Open the original track or skip to the next
        artist.
      </p>
      <button className="quiet" onClick={retry}>
        Retry player
      </button>
    </div>
  );
}
