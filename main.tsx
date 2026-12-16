import { useState, useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  AudioLines,
  Radio,
  Flame,
  Snowflake,
  Orbit,
  Repeat2,
  ArrowRight,
  ArrowLeft,
  Dna,
  History,
  Headphones,
  Share2,
} from "lucide-react";
import { Cloud, Check, clock } from "./sound";
import catalog from "./tracks.json";
import "./style.css";
const reactions = ["Heat", "Intrigue", "Chills", "Replay"];
const icons = [Flame, Orbit, Snowflake, Repeat2];
type Mark = {
  kind: string;
  track: string;
  ms: number;
  id: string;
  created: number;
};
const offline =
  location.protocol === "file:" ||
  !["localhost", "127.0.0.1"].includes(location.hostname) ||
  location.port !== "4173";
const store = (() => {
  try {
    return window.localStorage;
  } catch {
    return {
      getItem: (_: string) => null,
      setItem: (_: string, __: string) => {},
    };
  }
})();
const day = new Date().toLocaleDateString("sv-SE");
const key = "session-" + day;
function lineup() {
  let seed = Number(day.replaceAll("-", ""));
  const a = [...catalog];
  for (let i = a.length - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, 5);
}
const tracks = lineup();
function Art({ index }: { index: number }) {
  return useMemo(
    () => (
      <svg
        aria-hidden="true"
        viewBox="-190 -170 380 340"
        className="art"
        style={{ filter: "hue-rotate(" + index * 31 + "deg)" }}
      >
        {Array.from({ length: 155 }, (_, i) => {
          const a = (i * Math.PI) / 77.5,
            r = 96 + 17 * Math.sin(3 * a + index);
          return (
            <ellipse
              key={i}
              cx={r}
              cy="0"
              rx={48 + 22 * Math.sin(3 * a + 0.6)}
              ry="71"
              transform={
                "rotate(" +
                a * 57.296 +
                ") rotate(" +
                Math.sin(a * 2) * 60 +
                " " +
                r +
                " 0)"
              }
              fill="none"
              stroke={
                "hsl(" +
                (245 + 42 * Math.cos(a)) +
                " 100% " +
                (68 + 17 * Math.sin(a * 3)) +
                "%)"
              }
              strokeWidth=".9"
              opacity=".84"
            />
          );
        })}
      </svg>
    ),
    [index],
  );
}
function App() {
  const [page, go] = useState("Discover"),
    [index, select] = useState(() =>
      Math.min(5, Number(store.getItem(key)) || 0),
    );
  const [marks, save] = useState<Mark[]>([]),
    [ms, tick] = useState(-1),
    [demo, test] = useState(false),
    [message, say] = useState(""),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false);
  const current = tracks[index],
    track = demo ? "test" : current?.id;
  const mine = marks.filter((m) => m.track === track);
  const real = marks.filter((m) => m.track !== "test");
  useEffect(() => {
    (async () => {
      try {
        if (offline) save(JSON.parse(store.getItem("marks") || "[]"));
        else {
          const res = await fetch("/api/reactions");
          if (!res.ok) throw Error();
          save(await res.json());
        }
        setReady(true);
      } catch {
        say("History unavailable. Reload to reconnect.");
      }
    })();
  }, []);
  function move(n: number) {
    store.setItem(key, String(n));
    select(n);
    tick(-1);
    test(false);
    say("");
    go("Discover");
  }
  async function mark(kind: string) {
    if (ms < 0 || !ready || busy) return;
    const item = {
      kind,
      track,
      ms,
      id: crypto.randomUUID(),
      created: Date.now(),
    };
    setBusy(true);
    try {
      if (offline && !demo)
        store.setItem("marks", JSON.stringify([item, ...real]));
      else if (
        !demo &&
        !(
          await fetch("/api/reactions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item),
          })
        ).ok
      )
        throw Error();
      save((prev) => [item, ...prev]);
      say(kind + " at " + clock(ms) + (demo ? " · practice only" : " · saved"));
    } catch {
      say("Could not save. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const count = (k: string) => real.filter((m) => m.kind === k).length;
  const bins = new Map<string, number>();
  for (const m of real) {
    const k = m.track + "@" + Math.floor(m.ms / 10000);
    bins.set(k, (bins.get(k) || 0) + 1);
  }
  const peak = Math.max(1, ...bins.values());
  const summary =
    "My Sistrum Sound DNA • " +
    reactions.map((k) => k + " " + count(k)).join(" / ");
  async function share() {
    try {
      if (navigator.share) await navigator.share({ text: summary });
      else {
        await navigator.clipboard.writeText(summary);
        say("Summary copied");
      }
    } catch {
      say(summary);
    }
  }
  return (
    <>
      <header>
        <strong>
          <AudioLines size={32} /> SISTRUM
        </strong>
        <nav>
          {["Discover", "History", "Sound DNA"].map((p, i) => {
            const Icon = [Radio, History, Dna][i];
            return (
              <button
                key={p}
                aria-pressed={p === page}
                onClick={() => {
                  if (p !== page) {
                    tick(-1);
                    say("");
                    go(p);
                  }
                }}
              >
                <Icon size={17} />
                {p}
              </button>
            );
          })}
        </nav>
        <span className="avatar">NRN</span>
      </header>
      <main>
        <div className="top">
          <div>
            <label>
              <Headphones size={15} /> NRN &nbsp; / &nbsp; DAILY SESSION
            </label>
            <h1>
              {page === "Discover"
                ? current
                  ? "Blind Frequency"
                  : "Session complete"
                : page}
            </h1>
          </div>
          {page === "Discover" && (
            <div className="progress">
              <b>{Math.min(index + 1, 5)} / 5</b>
              <div>
                {tracks.map((_, i) => (
                  <i key={i} className={i <= index ? "lit" : ""} />
                ))}
              </div>
            </div>
          )}
        </div>
        {page === "Discover" && current ? (
          <>
            <section>
              <aside>
                <Art index={index} />
                <label>FREQ. 0{index + 1}</label>
              </aside>
              <article>
                <div className="row">
                  <label>{demo ? "PRACTICE" : "NOW PLAYING"}</label>
                  <button
                    className="link"
                    onClick={() => {
                      test(!demo);
                      tick(-1);
                      say("");
                    }}
                  >
                    {demo ? "Back to track" : "Sound check"}
                  </button>
                </div>
                <h2>{demo ? "Signal test" : current.title}</h2>
                <p>
                  {demo
                    ? "Offline synth · Excluded from Sound DNA"
                    : "Nicholas Reyes Natividad  /  " +
                      (current.genre || "NRN")}
                </p>
                {demo ? (
                  <Check tick={tick} />
                ) : (
                  <Cloud key={track} url={current.url} tick={tick} />
                )}
                <div className="row">
                  <h3>Drop Detector</h3>
                  <code>{clock(Math.max(ms, 0))}</code>
                </div>
                <p>
                  {ms < 0
                    ? "Press play, then tap a feeling to mark the moment."
                    : "Tap a feeling as often as it hits."}
                </p>
                <div className="feel">
                  {reactions.map((k, i) => {
                    const Icon = icons[i];
                    return (
                      <button
                        key={k}
                        disabled={ms < 0 || busy || !ready}
                        onClick={() => mark(k)}
                      >
                        <Icon />
                        {k}
                      </button>
                    );
                  })}
                </div>
              </article>
            </section>
            <footer>
              <button disabled={!index || busy} onClick={() => move(index - 1)}>
                <ArrowLeft size={17} />
                Previous
              </button>
              <span>{mine.length} moments</span>
              <button
                disabled={busy}
                className="primary"
                onClick={() => move(index + 1)}
              >
                {index === 4 ? "Finish session" : "Next track"}
                <ArrowRight size={17} />
              </button>
            </footer>
            {mine.length > 0 && (
              <div className="tags">
                {mine.slice(0, 12).map((m) => (
                  <code key={m.id}>
                    {m.kind} · {clock(m.ms)}
                  </code>
                ))}
              </div>
            )}
          </>
        ) : (
          <article className="report">
            {page === "History" ? (
              <>
                {!real.length && (
                  <p>Mark a moment during playback to start your history.</p>
                )}
                {real.map((m) => {
                  const t = catalog.find((c) => c.id === m.track);
                  return (
                    <div className="record" key={m.id}>
                      <a href={t?.url} target="_blank" rel="noreferrer">
                        {t?.title || m.track}
                      </a>
                      <span>
                        {m.kind} · {clock(m.ms)}
                      </span>
                      <small>{new Date(m.created).toLocaleDateString()}</small>
                    </div>
                  );
                })}
              </>
            ) : (
              <>
                <h2>{real.length} saved moments</h2>
                <p>All sessions · Your personal reaction mix</p>
                {reactions.map((k) => (
                  <div key={k} className="meter">
                    {k}
                    <progress value={count(k)} max={real.length || 1} />
                    {count(k)}
                  </div>
                ))}
                {!!real.length && (
                  <>
                    <h3>Moment map</h3>
                    <p>Most marked 10-second sections · personal history</p>
                    {[...bins]
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 5)
                      .map(([k, n]) => {
                        const [id, section] = k.split("@");
                        return (
                          <div className="record" key={k}>
                            <span>
                              {catalog.find((t) => t.id === id)?.title}
                            </span>
                            <code>
                              {clock(Number(section) * 10000)} –{" "}
                              {clock(Number(section) * 10000 + 10000)}
                            </code>
                            <progress
                              style={{ width: "30%" }}
                              max={peak}
                              value={n}
                            />
                            <b>{n}</b>
                          </div>
                        );
                      })}
                  </>
                )}
                <button disabled={!real.length} onClick={share}>
                  <Share2 size={16} />
                  Share summary
                </button>
              </>
            )}
            <button
              className="primary"
              onClick={() => move(index === 5 ? 0 : index)}
            >
              {index === 5 ? "Replay session" : "Return to session"}
            </button>
          </article>
        )}
        <p role="status">{message}</p>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
