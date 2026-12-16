"use client";
import { useEffect, useState } from "react";
import type { PickTrack } from "../lib/soundcloud/types";
import Discovery from "./Discovery";
import UserMenu from "./UserMenu";
export default function DiscoveryQueue() {
  const [tracks, set] = useState<PickTrack[]>([]),
    [message, say] = useState(""),
    [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/soundcloud/discover", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (r) => {
        const data = await r.json();
        if (controller.signal.aborted) return;
        if (r.ok && data.tracks?.length === 5) set(data.tracks);
        else
          say(
            r.status === 429
              ? "Too many requests. Wait a minute and retry."
              : data.status === "incomplete"
                ? "We couldn’t find five eligible artists today."
                : data.status === "missing_credentials"
                  ? "SoundCloud credentials are missing."
                  : r.status === 401
                    ? "Sign in again to continue."
                    : "SoundCloud is unavailable. Try again later.",
          );
      })
      .catch(() => {
        if (!controller.signal.aborted)
          say("Connection interrupted. Please retry.");
      });
    return () => controller.abort();
  }, [attempt]);
  if (tracks.length) return <Discovery tracks={tracks} />;
  return (
    <main>
      <UserMenu />
      <h2>Blind Frequency</h2>
      <p role="status">{message || "Finding five artists on SoundCloud…"}</p>
      {message && (
        <button
          className="action mt-4"
          onClick={() => {
            say("");
            retry(attempt + 1);
          }}
        >
          Retry
        </button>
      )}
    </main>
  );
}
