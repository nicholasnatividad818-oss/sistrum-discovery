"use client";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { post } from "../lib/supabase/client";
export default function UserMenu() {
  const [busy, set] = useState(false);
  const [failed, error] = useState(false);
  async function logout() {
    set(true);
    error(false);
    document.querySelectorAll("audio").forEach((el) => el.pause());
    try {
      const response = await post("logout");
      if (!response.ok) throw Error();
      if (typeof window.BroadcastChannel === "function") {
        const channel = new window.BroadcastChannel("sistrum-session");
        channel.postMessage("logout");
        channel.close();
      }
      window.dispatchEvent(new Event("sistrum-lock"));
      window.location.replace("/login");
    } catch {
      error(true);
      set(false);
    }
  }
  return (
    <>
      <button
        aria-label="Sign out"
        title="Sign out"
        disabled={busy}
        className="quiet"
        onClick={logout}
      >
        <LogOut size={18} />
      </button>
      {failed && <span role="alert">Sign-out failed. Retry.</span>}
    </>
  );
}
