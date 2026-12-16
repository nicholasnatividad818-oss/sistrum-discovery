"use client";
import { useState } from "react";
import { Mail, Headphones, AudioLines } from "lucide-react";
import { post } from "../lib/supabase/client";
import { Landscape } from "./Discovery";
export default function LoginForm({ invalid = false }: { invalid?: boolean }) {
  const [state, set] = useState("ready");
  const busy = state === "busy";
  return (
    <>
      <header className="flex justify-between">
        <strong className="flex items-center gap-2 tracking-[.16em]">
          <AudioLines size={32} color="#ffa276" />
          SISTRUM
        </strong>
      </header>
      <main>
        <section className="panel entry">
          <div className="visual">
            <Landscape color="#ff8255" />
            <span>01 — 05 &nbsp; / &nbsp; STEREO</span>
          </div>
          <div className="copy">
            <div className="eyebrow">
              <Headphones size={16} /> DAILY DISCOVERY
            </div>
            <h1>
              Blind
              <br />
              Frequency<span>.</span>
            </h1>
            {invalid && (
              <p role="alert" className="text-orange-200 mb-4">
                We couldn’t verify that link. Request a fresh one and open it in
                this browser.
              </p>
            )}
            {state === "sent" ? (
              <div role="status">
                <h3>Check your inbox</h3>
                <p className="muted mt-2">
                  If your address is eligible, a sign-in link will arrive
                  shortly. Open the latest link in this browser.
                </p>
                <button className="quiet mt-4" onClick={() => set("ready")}>
                  Use another email
                </button>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busy) return;
                  const email = new FormData(e.currentTarget).get("email");
                  set("busy");
                  try {
                    const r = await post("link", { email });
                    set(
                      r.status === 202
                        ? "sent"
                        : r.status === 429
                          ? "wait"
                          : "error",
                    );
                  } catch {
                    set("error");
                  }
                }}
              >
                <p className="muted mb-5">
                  Sign in to explore five sounds and mark your favorite moments.
                </p>
                <label htmlFor="email">Email address</label>
                <input
                  className="email"
                  required
                  autoComplete="email"
                  type="email"
                  name="email"
                  id="email"
                  maxLength={254}
                  placeholder="you@example.com"
                />
                <button className="action w-full" disabled={busy}>
                  <Mail size={18} />
                  {busy ? "Sending…" : "Email me a sign-in link"}
                </button>
                <p className="mt-2" role="status">
                  {state === "wait"
                    ? "Too many requests. Wait before trying again."
                    : state === "error"
                      ? "Could not request a link. Check the address and try again."
                      : ""}
                </p>
                <p className="fine">
                  New here? Requesting a link creates an account. This pilot
                  uses fictional artists and synthesized previews.
                </p>
              </form>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
