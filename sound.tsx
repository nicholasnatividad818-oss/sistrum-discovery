import { useEffect, useRef, useState } from "react";
import { Play, Pause, ExternalLink } from "lucide-react";
type Widget = {
  bind: (
    event: string,
    cb: (data: { currentPosition: number }) => void,
  ) => void;
  unbind: (event: string) => void;
};
declare global {
  interface Window {
    SC?: {
      Widget: ((el: HTMLIFrameElement) => Widget) & {
        Events: Record<string, string>;
      };
    };
  }
}
export const clock = (ms: number) =>
  Math.floor(ms / 60000) +
  ":" +
  String(Math.floor(ms / 1000) % 60).padStart(2, "0");
export function Cloud({
  url,
  tick,
}: {
  url: string;
  tick: (n: number) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [note, set] = useState("Connecting to SoundCloud…");
  useEffect(() => {
    let widget: Widget | undefined,
      events: string[] = [];
    const fail = () =>
      set("Can’t connect? Try Sound check or open the original.");
    const timeout = setTimeout(fail, 12000);
    function connect() {
      if (!frame.current || !window.SC) return;
      const api = window.SC.Widget;
      widget = api(frame.current);
      events = ["READY", "PLAY_PROGRESS", "SEEK", "ERROR"].map(
        (k) => api.Events[k],
      );
      widget.bind(events[0], () => {
        clearTimeout(timeout);
        set("");
      });
      for (const event of events.slice(1, 3))
        widget.bind(event, (e) => {
          if (Number.isFinite(e.currentPosition)) {
            set("");
            tick(Math.round(e.currentPosition));
          }
        });
      widget.bind(events[3], () => {
        tick(-1);
        fail();
      });
    }
    let script = document.querySelector<HTMLScriptElement>("#sc");
    if (!script) {
      script = document.createElement("script");
      script.id = "sc";
      script.src = "https://w.soundcloud.com/player/api.js";
      document.head.append(script);
    }
    if (window.SC) connect();
    else {
      script.addEventListener("load", connect);
      script.onerror = () => {
        script?.remove();
        fail();
      };
    }
    return () => {
      clearTimeout(timeout);
      script?.removeEventListener("load", connect);
      events.forEach((e) => widget?.unbind(e));
    };
  }, [url, tick]);
  return (
    <>
      <iframe
        title="SoundCloud player"
        ref={frame}
        src={
          "https://w.soundcloud.com/player/?url=" +
          encodeURIComponent(url) +
          "&auto_play=false&show_playcount=false&show_artwork=false&color=%238354fa&show_comments=false"
        }
      />
      <small>
        {note}
        <a href={url} target="_blank" rel="noreferrer">
          SoundCloud <ExternalLink size={13} />
        </a>
      </small>
    </>
  );
}
// A separate 16-second synthesized loop for testing without a network.
export function Check({ tick }: { tick: (n: number) => void }) {
  const ctx = useRef<AudioContext | null>(null);
  const [playing, set] = useState(false);
  useEffect(
    () => () => {
      void ctx.current?.close();
    },
    [],
  );
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => tick(Math.floor(ctx.current!.currentTime * 1000) % 16000),
      50,
    );
    return () => clearInterval(timer);
  }, [playing, tick]);
  async function toggle() {
    if (!ctx.current) {
      const c = (ctx.current = new AudioContext());
      const buffer = c.createBuffer(1, c.sampleRate * 16, c.sampleRate),
        d = buffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        const t = i / c.sampleRate,
          b = t % 0.5,
          s = t % 0.25,
          f = [55, 65.406, 49, 41.203][Math.floor(t / 4)];
        const arp = [2, 3, 4, 6, 8, 6, 4, 3][Math.floor(t * 4) % 8];
        d[i] =
          0.34 *
            Math.sin(6.283 * (48 * b + 1.8 * (1 - Math.exp(-40 * b)))) *
            Math.exp(-12 * b) +
          0.23 * Math.sin(6.283 * f * b) * Math.sin(Math.PI * b * 2) +
          0.16 *
            Math.sin(6.283 * arp * f * s) *
            Math.sin(Math.PI * s * 4) *
            Math.exp(-7 * s) +
          (t >= 8 ? 0.08 * (Math.random() - 0.5) * Math.exp(-80 * s) : 0);
      }
      const src = c.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(c.destination);
      src.start();
    }
    if (playing) await ctx.current.suspend();
    else await ctx.current.resume();
    set(!playing);
  }
  return (
    <button className="check" onClick={toggle}>
      {playing ? <Pause /> : <Play />}
      {playing ? "Pause" : "Play"} synth loop · 0:16
    </button>
  );
}
