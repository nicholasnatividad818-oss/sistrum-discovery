"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  AudioLines,
  ArrowRight,
  ArrowLeft,
  LogOut,
  Flame,
  Orbit,
  Snowflake,
  Repeat2,
  Play,
  Pause,
  Trash2,
  Bookmark,
  Headphones,
  Mail,
  Check,
  Radio,
} from "lucide-react";
import { tracks, preview, duration } from "../fixtures/tracks";

const feelings = ["Heat", "Intrigue", "Chills", "Replay"];
const icons = [Flame, Orbit, Snowflake, Repeat2];
type Mark = { index: number; time: number; kind: number; id: string };
const stamp = (t: number) => "0:" + String(Math.floor(t)).padStart(2, "0");
const storage = "sistrum-fixture-v1";
const expiry = "sistrum-demo-expiry";
function Landscape({ index }: { index: number }) {
  return useMemo(
    () => (
      <svg
        className="land"
        viewBox="0 0 500 500"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sky" x2="0" y2="1">
            <stop stopColor="#221b42" />
            <stop offset=".48" stopColor={tracks[index].color} />
            <stop offset="1" stopColor="#150f25" />
          </linearGradient>
          <linearGradient id="sun" x2="0" y2="1">
            <stop stopColor="#fff6cf" />
            <stop offset="1" stopColor={tracks[index].color} />
          </linearGradient>
          <filter id="dust">
            <feTurbulence
              baseFrequency=".71"
              numOctaves="3"
              stitchTiles="stitch"
            />
          </filter>
        </defs>
        <rect width="500" height="500" fill="url(#sky)" />
        {[140, 168, 196, 224].map((r) => (
          <circle
            key={r}
            cx="250"
            cy="216"
            r={r}
            fill="none"
            stroke="#fff"
            opacity=".21"
          />
        ))}
        <circle cx="250" cy="216" r="112" fill="url(#sun)" />
        {Array.from({ length: 48 }, (_, i) => {
          const path = Array.from({ length: 126 }, (_, j) => {
            const x = j * 4,
              y =
                245 +
                5.9 * i +
                32 * Math.sin(x / 87 + i / 10 + index) +
                23 * Math.cos(x / 44 - i / 14) +
                12 * Math.sin(x / 21 + i / 16) +
                5 * Math.sin(x / 9 + i / 4) -
                Math.abs(x - 250) * 0.19;
            return (j ? "L" : "M") + x + " " + y.toFixed(1);
          }).join("");
          return (
            <path
              key={i}
              d={path + "V550H0Z"}
              stroke={tracks[index].color}
              strokeWidth=".85"
              fill="#111020"
              fillOpacity={0.14 + i / 70}
            />
          );
        })}
        <rect
          width="500"
          height="500"
          filter="url(#dust)"
          opacity=".18"
          style={{ mixBlendMode: "screen" }}
        />
      </svg>
    ),
    [index],
  );
}
function Player({
  index,
  start,
  onMark,
}: {
  index: number;
  start: number;
  onMark: (kind: number, time: number) => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [state, set] = useState<
    "idle" | "loading" | "playing" | "paused" | "error"
  >("idle");
  const [time, seek] = useState(start);
  const playing = state === "playing";
  useEffect(() => {
    const el = audio.current!;
    return () => {
      el.pause();
      if (el.src) URL.revokeObjectURL(el.src);
      el.removeAttribute("src");
    };
  }, []);
  async function toggle() {
    const el = audio.current!;
    if (playing) {
      el.pause();
      return;
    }
    set("loading");
    try {
      if (!el.src || state === "error") {
        if (el.src) URL.revokeObjectURL(el.src);
        el.src = URL.createObjectURL(preview(index));
      }
      el.currentTime = time >= duration ? 0 : time;
      await el.play();
    } catch {
      set("error");
    }
  }
  return (
    <>
      <audio
        ref={audio}
        onPlaying={() => set("playing")}
        onPause={() => set("paused")}
        onError={() => set("error")}
        onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
      />
      <div className="flex items-center gap-4 my-7">
        <button
          className="play"
          disabled={state === "loading"}
          aria-label={playing ? "Pause" : state === "error" ? "Retry" : "Play"}
          onClick={toggle}
        >
          {playing ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
        </button>
        <div className="grow min-w-0">
          <input
            aria-label="Seek"
            className="w-full"
            type="range"
            min="0"
            max={duration}
            step=".01"
            value={time}
            onChange={(e) => {
              const t = Number(e.target.value);
              seek(t);
              if (audio.current?.src) audio.current.currentTime = t;
            }}
          />
          <div className="flex justify-between font-mono text-xs muted">
            <span>{stamp(time)}</span>
            <span>0:24</span>
          </div>
        </div>
      </div>
      <h3 className="font-semibold text-lg">Drop Detector</h3>
      <p className="muted text-sm mt-1" role="status">
        {state === "error"
          ? "Audio unavailable. Retry play or skip this track."
          : state === "loading"
            ? "Preparing preview…"
            : playing
              ? "Tap a feeling to save this second."
              : "Press play to mark a moment."}
      </p>
      <div className="grid grid-cols-4 gap-2 mt-4">
        {feelings.map((name, k) => {
          const Icon = icons[k];
          return (
            <button
              key={name}
              className="feel"
              disabled={!playing}
              onClick={() => onMark(k, audio.current!.currentTime)}
            >
              <Icon color={["#ffa16d", "#bea5ff", "#74ddff", "#86edbd"][k]} />
              {name}
            </button>
          );
        })}
      </div>
    </>
  );
}
export default function Discovery() {
  const [stage, setStage] = useState<"out" | "link" | "in">("out");
  const [index, choose] = useState(0),
    [start, seek] = useState(0),
    [marks, save] = useState<Mark[]>([]),
    [note, tell] = useState(""),
    [journal, show] = useState(false);
  const track = tracks[index];
  function leave(message: string) {
    setStage("out");
    choose(0);
    seek(0);
    save([]);
    show(false);
    tell(message);
    try {
      sessionStorage.removeItem(expiry);
    } catch {}
  }
  function enter() {
    try {
      const saved = JSON.parse(localStorage.getItem(storage) || "[]");
      if (
        !Array.isArray(saved) ||
        !saved.every(
          (m) =>
            m &&
            Number.isInteger(m.index) &&
            tracks[m.index] &&
            Number.isInteger(m.kind) &&
            feelings[m.kind] &&
            Number.isFinite(m.time) &&
            m.time >= 0 &&
            m.time <= duration &&
            typeof m.id === "string",
        )
      )
        throw Error();
      save(saved);
    } catch {
      tell("History unavailable. This session is temporary.");
    }
    setStage("in");
  }
  useEffect(() => {
    try {
      if (Number(sessionStorage.getItem(expiry)) > Date.now()) enter();
    } catch {}
  }, []);
  useEffect(() => {
    if (stage !== "in") return;
    let until = Date.now() + 1800000;
    try {
      until = Number(sessionStorage.getItem(expiry)) || until;
    } catch {}
    const check = () => {
      if (Date.now() >= until) leave("Session expired. Sign in again.");
    };
    const timer = setInterval(check, 1000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [stage]);
  function move(i: number, t = 0) {
    choose(i);
    seek(t);
    show(false);
    tell("");
  }
  function update(list: Mark[], msg: string) {
    save(list);
    try {
      localStorage.setItem(storage, JSON.stringify(list));
      tell(msg);
    } catch {
      tell("Storage unavailable. Changes last for this session only.");
    }
  }
  const signed = stage === "in";
  return (
    <>
      <header className="flex items-center justify-between">
        <strong className="flex items-center gap-2 tracking-[.16em]">
          <AudioLines size={32} color="#ffa276" /> SISTRUM
        </strong>
        {signed ? (
          <div className="flex items-center gap-2">
            <button
              className="quiet"
              onClick={() => {
                show(!journal);
                tell("");
              }}
            >
              {journal ? <Radio size={17} /> : <Bookmark size={17} />}
              {journal ? "Discover" : "Saved (" + marks.length + ")"}
            </button>
            <button
              aria-label="Sign out"
              title="Sign out"
              className="quiet"
              onClick={() => leave("Signed out.")}
            >
              <LogOut size={18} />
            </button>
          </div>
        ) : (
          <span className="eyebrow">PROTOTYPE</span>
        )}
      </header>
      <main>
        {!signed ? (
          <section className="panel entry">
            <div className="visual">
              <Landscape index={0} />
              <span>01 — 05 &nbsp; / &nbsp; STEREO</span>
            </div>
            <div className="copy">
              <div className="eyebrow">
                <Headphones size={16} /> DAILY DISCOVERY
              </div>
              {stage === "out" ? (
                <>
                  <h1>
                    Blind
                    <br />
                    Frequency<span>.</span>
                  </h1>
                  <p className="muted">
                    Five artists. No play counts. Listen for the moments you
                    want to keep.
                  </p>
                  <button
                    className="action w-full mt-8"
                    onClick={() => {
                      tell("");
                      setStage("link");
                    }}
                  >
                    <Mail size={19} /> Sign in with demo email
                  </button>
                </>
              ) : (
                <>
                  <h2>Your demo link</h2>
                  <p className="muted">listener@example.com</p>
                  <button
                    className="action w-full mt-7"
                    onClick={() => {
                      try {
                        sessionStorage.setItem(
                          expiry,
                          String(Date.now() + 1800000),
                        );
                      } catch {}
                      enter();
                    }}
                  >
                    Open demo link <ArrowRight size={18} />
                  </button>
                  <button
                    className="quiet mt-3"
                    onClick={() => setStage("out")}
                  >
                    Back
                  </button>
                </>
              )}
              <p className="fine">
                Simulated sign-in. No email is sent. Fictional artists and
                original synth previews. Saved moments stay in this browser’s
                shared demo profile.
              </p>
            </div>
          </section>
        ) : journal || !track ? (
          <section className="panel block! copy">
            <div className="eyebrow">LISTENING JOURNAL</div>
            <h2>{journal ? "Saved moments" : "Session complete"}</h2>
            {!marks.length && (
              <p className="muted">
                No moments yet. Tap a feeling while listening to save one.
              </p>
            )}
            {marks.map((m) => (
              <div
                className="flex items-center justify-between border-b border-white/10 py-3"
                key={m.id}
              >
                <button
                  className="text-left"
                  onClick={() => move(m.index, m.time)}
                >
                  <b>{tracks[m.index].title}</b>
                  <br />
                  <small className="muted">
                    {tracks[m.index].artist} · {feelings[m.kind]} ·{" "}
                    {stamp(m.time)}
                  </small>
                </button>
                <button
                  className="quiet"
                  aria-label={
                    "Remove " + tracks[m.index].title + " at " + stamp(m.time)
                  }
                  onClick={() =>
                    update(
                      marks.filter((x) => x.id !== m.id),
                      "Moment removed",
                    )
                  }
                >
                  <Trash2 size={17} />
                </button>
              </div>
            ))}
            <button
              className="action mt-6"
              onClick={() => move(track ? index : 0)}
            >
              {track ? "Return to session" : "Replay session"}
              <ArrowRight size={17} />
            </button>
          </section>
        ) : (
          <>
            <div className="flex justify-between items-end mb-6">
              <div>
                <div className="eyebrow">DAILY SET / DEMO</div>
                <h2 className="mb-0!">Blind Frequency</h2>
              </div>
              <span className="font-mono text-sm">0{index + 1} / 05</span>
            </div>
            <section className="panel">
              <div className="visual">
                <Landscape index={index} />
                <span>SISTRUM &nbsp; / &nbsp; 0{index + 1}</span>
              </div>
              <div className="copy">
                <div className="eyebrow">
                  <Radio size={17} /> {track.genre.toUpperCase()}
                </div>
                <h2>{track.title}</h2>
                <p className="muted">{track.artist}</p>
                <Player
                  key={index}
                  index={index}
                  start={start}
                  onMark={(kind, time) =>
                    update(
                      [
                        { index, time, kind, id: crypto.randomUUID() },
                        ...marks,
                      ],
                      feelings[kind] + " saved at " + stamp(time),
                    )
                  }
                />
              </div>
            </section>
            <div className="flex justify-between items-center mt-5">
              <button
                className="quiet"
                disabled={!index}
                onClick={() => move(index - 1)}
              >
                <ArrowLeft size={17} />
                Previous
              </button>
              <button className="action" onClick={() => move(index + 1)}>
                {index === 4 ? "Finish session" : "Next artist"}
                <ArrowRight size={17} />
              </button>
            </div>
          </>
        )}
        <p className="mt-4 text-center text-orange-200" aria-live="polite">
          {note}
        </p>
      </main>
    </>
  );
}
