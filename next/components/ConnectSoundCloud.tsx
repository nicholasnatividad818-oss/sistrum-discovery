"use client";
import { useState, useEffect } from "react";
const path = "/auth/soundcloud/connect";
export default function ConnectSoundCloud() {
  const [status, set] = useState("checking"),
    [name, label] = useState(""),
    [notice, say] = useState("");
  async function request(method: string, signal?: AbortSignal) {
    try {
      const r = await fetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        signal: signal ?? AbortSignal.timeout(15000),
      });
      const data = await r.json();
      if (signal?.aborted) return;
      if (!r.ok) throw Error();
      if (method === "POST") {
        const target = new URL(data.url);
        if (
          target.origin !== "https://secure.soundcloud.com" ||
          target.pathname !== "/authorize"
        )
          throw Error();
        window.location.assign(target.href);
        return;
      }
      set(data.status);
      label(data.username || "");
      if (method === "DELETE")
        say(
          "Link removed from this session. Manage app permissions on SoundCloud.",
        );
    } catch {
      if (!signal?.aborted) set("error");
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    if (
      new URLSearchParams(window.location.search).get("soundcloud") === "failed"
    )
      say("Connection was cancelled or expired. Please try again.");
    void request("GET", controller.signal);
    return () => controller.abort();
  }, []);
  if (status === "disabled") return null;
  const linked = status === "connected";
  return (
    <aside
      aria-label="SoundCloud account"
      className="flex flex-wrap items-center justify-center gap-3 px-4 py-2 text-sm"
    >
      <span role="status">
        {notice ||
          (linked
            ? "Linked to " + name
            : status === "error"
              ? "Could not verify the link."
              : status === "checking"
                ? "Checking SoundCloud…"
                : "Optional · Connect to verify your SoundCloud profile. Leaving clears session moments.")}
      </span>
      <button
        className="quiet"
        disabled={status === "checking"}
        onClick={() => {
          say("");
          set("checking");
          void request(linked ? "DELETE" : status === "error" ? "GET" : "POST");
        }}
      >
        {linked
          ? "Unlink"
          : status === "error"
            ? "Retry"
            : "Connect SoundCloud"}
      </button>
    </aside>
  );
}
