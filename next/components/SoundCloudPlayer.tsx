"use client";
import { useState, useRef, useEffect } from "react";
import type { PickTrack } from "../lib/soundcloud/types";
import { widget } from "../lib/soundcloud/widget";
import ArtistCard from "./ArtistCard";
import TrackUnavailable from "./TrackUnavailable";
import ReactionPanel from "./ReactionPanel";
type Props = {
  track: PickTrack;
  start: number;
  onMark: (k: number, t: number) => void;
};
export default function SoundCloudPlayer(props: Props) {
  return (
    <>
      <ArtistCard track={props.track} />
      {props.track.embed ? (
        <Embedded {...props} />
      ) : (
        <p className="fine">
          Listen on SoundCloud. Timestamp reactions require approved in-app
          playback.
        </p>
      )}
    </>
  );
}
function Embedded({ track, start, onMark }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [retry, setRetry] = useState(0),
    [failed, fail] = useState(false),
    [time, setTime] = useState(start),
    [playing, play] = useState(false);
  useEffect(() => {
    let closed = false,
      dispose = () => {},
      started = false;
    const timer = setTimeout(() => fail(true), 12000);
    widget()
      .then(({ Widget }) => {
        if (closed || !frame.current) return;
        const w = Widget(frame.current),
          e = Widget.Events;
        w.bind(e.READY, () => {
          clearTimeout(timer);
          if (start) w.seekTo(Math.round(start * 1000));
        });
        w.bind(e.PLAY, () => {
          started = true;
        });
        for (const event of [e.PLAY_PROGRESS, e.SEEK])
          w.bind(event, (d) => {
            if (Number.isFinite(d.currentPosition)) {
              setTime(d.currentPosition / 1000);
              play(started);
            }
          });
        for (const event of [e.PAUSE, e.FINISH])
          w.bind(event, () => {
            started = false;
            play(false);
          });
        w.bind(e.ERROR, () => fail(true));
        dispose = () => {
          for (const k of [
            "READY",
            "PLAY",
            "PLAY_PROGRESS",
            "SEEK",
            "PAUSE",
            "FINISH",
            "ERROR",
          ])
            w.unbind(e[k]);
          w.pause();
        };
      })
      .catch(() => {
        if (!closed) fail(true);
      });
    return () => {
      closed = true;
      clearTimeout(timer);
      dispose();
    };
  }, [retry, start, track.url]);
  if (failed)
    return (
      <TrackUnavailable
        retry={() => {
          play(false);
          fail(false);
          setRetry((n) => n + 1);
        }}
      />
    );
  return (
    <>
      <iframe
        key={retry}
        className="mt-4 w-full"
        height="166"
        ref={frame}
        title={"SoundCloud • " + track.title}
        src={
          "https://w.soundcloud.com/player/?url=" +
          encodeURIComponent(track.url) +
          "&auto_play=false&show_playcount=false&show_comments=false&show_user=true"
        }
      />
      <ReactionPanel time={time} playing={playing} mark={onMark} />
    </>
  );
}
