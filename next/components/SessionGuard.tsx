"use client";
import { useEffect, useState } from "react";
import { validSession } from "../lib/supabase/client";
import UserMenu from "./UserMenu";
export default function SessionGuard({
  owner,
  children,
}: {
  owner: string;
  children: React.ReactNode;
}) {
  const [locked, lock] = useState(false);
  useEffect(() => {
    let active = true,
      checking = false;
    const stop = () => {
      if (active) lock(true);
    };
    const channel =
      typeof window.BroadcastChannel === "function"
        ? new window.BroadcastChannel("sistrum-session")
        : null;
    if (channel) channel.onmessage = stop;
    async function check() {
      if (checking) return;
      checking = true;
      try {
        if (!(await validSession(owner))) stop();
      } catch {
        stop();
      } finally {
        checking = false;
      }
    }
    const timer = setInterval(check, 30000);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    window.addEventListener("sistrum-lock", stop);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      clearInterval(timer);
      channel?.close();
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("sistrum-lock", stop);
    };
  }, [owner]);
  return locked ? (
    <main>
      <h2>Listening paused</h2>
      <p>Sign in again to verify your session.</p>
      <a className="action mt-6" href="/login">
        Sign in
      </a>
      <UserMenu />
    </main>
  ) : (
    children
  );
}
