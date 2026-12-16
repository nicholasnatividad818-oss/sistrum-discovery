import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import Discovery from "../components/Discovery";
import { preview, duration } from "../fixtures/tracks";
import SessionGuard from "../components/SessionGuard";
const tracks = Array.from({ length: 5 }, (_, i) => ({
  title: "Song " + i,
  artist: "Artist " + i,
  genre: "Test",
  color: "#ff8050",
  root: 40 + i,
  tempo: 120,
}));
const dom = new JSDOM("<!doctype html><body></body>", {
  url: "http://localhost",
});
const { window } = dom;
Object.assign(globalThis, {
  window,
  document: window.document,
  sessionStorage: window.sessionStorage,
  localStorage: window.localStorage,
});
const { fireEvent, render, cleanup, waitFor } =
  await import("@testing-library/react");
let fail = false;
window.HTMLMediaElement.prototype.play = async function () {
  if (fail) throw Error("unavailable");
  this.dispatchEvent(new window.Event("playing"));
};
window.HTMLMediaElement.prototype.pause = function () {};
function login() {
  return render(
    <SessionGuard owner="alice">
      <Discovery tracks={tracks} />
    </SessionGuard>,
  );
}
test("five artists and five 24-second PCM previews", async () => {
  assert.equal(new Set(tracks.map((t) => t.artist)).size, 5);
  const sounds = new Set();
  for (let i = 0; i < 5; i++) {
    const data = Buffer.from(await preview(i, tracks[i]).arrayBuffer());
    assert.equal(data.toString("ascii", 0, 4), "RIFF");
    assert.equal(data.length, 44 + duration * 22050 * 2);
    sounds.add(data.subarray(100, 300).toString("hex"));
  }
  assert.equal(sounds.size, 5);
});
test("error recovery, mark, restore, remove, finish and clear on unmount", async (t) => {
  t.after(cleanup);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ id: "alice" }),
  );
  let v = login();
  assert.ok(v.getByText("Heat").hasAttribute("disabled"));
  fail = true;
  fireEvent.click(v.getByLabelText("Play"));
  await waitFor(() => v.getByLabelText("Retry"));
  fail = false;
  fireEvent.click(v.getByLabelText("Retry"));
  fireEvent.change(v.getByLabelText("Seek"), { target: { value: "12.5" } });
  fireEvent.click(v.getByText("Heat"));
  v.getByText("Heat saved at 0:12");

  fireEvent.click(v.getByText("Saved (1)"));
  fireEvent.click(v.getByText(tracks[0].title));
  assert.equal((v.getByLabelText("Seek") as HTMLInputElement).value, "12.5");
  fireEvent.click(v.getByText("Saved (1)"));
  fireEvent.click(v.getByLabelText(/Remove/));
  v.getByText(/No moments yet/);
  fireEvent.click(v.getByText("Return to session"));
  for (const [i, track] of tracks.entries()) {
    v.getByText(track.artist);
    fireEvent.click(v.getByText(i === 4 ? "Finish session" : "Next artist"));
  }
  v.getByText("Session complete");
  fireEvent.click(v.getByText("Replay session"));
  cleanup();
  login().getByText("Saved (0)");
});
test("invalid session locks playback and discards marks", async (t) => {
  t.after(cleanup);
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 401 }),
  );
  const v = login();
  fireEvent(document, new window.Event("visibilitychange"));
  await waitFor(() => v.getByText("Listening paused"));
  assert.equal(document.querySelector("audio"), null);
  assert.equal(v.queryByText(/Saved \(/), null);
});

test("link-only mode never mounts the widget or demo player", (t) => {
  t.after(cleanup);
  const view = render(
    <Discovery
      tracks={[
        {
          artist: "NRN",
          title: "Song",
          genre: "Bass",
          color: "#ff7755",
          urn: "soundcloud:tracks:1",
          artistUrn: "soundcloud:users:1",
          profile: "https://soundcloud.com/nrn",
          url: "https://soundcloud.com/nrn/song",
          independent: false,
          embed: false,
        },
      ]}
    />,
  );
  assert.equal(
    view.getByText(/Open track on SoundCloud/).getAttribute("href"),
    "https://soundcloud.com/nrn/song",
  );
  assert.equal(document.querySelector("iframe,audio"), null);
  assert.equal(view.queryByText("Heat"), null);
});
test("approved widget reacts to playback events and records minutes correctly", async (t) => {
  t.after(cleanup);
  const handlers = new Map<string, (d?: object) => void>();
  Object.assign(window, {
    SC: {
      Widget: Object.assign(
        () => ({
          bind: (k: string, f: (d?: object) => void) => handlers.set(k, f),
          unbind: (k: string) => handlers.delete(k),
          pause() {},
          seekTo() {},
        }),
        {
          Events: Object.fromEntries(
            [
              "READY",
              "PLAY",
              "PLAY_PROGRESS",
              "SEEK",
              "PAUSE",
              "FINISH",
              "ERROR",
            ].map((k) => [k, k]),
          ),
        },
      ),
    },
  });
  t.after(() => Reflect.deleteProperty(window, "SC"));
  const source = {
    artist: "NRN",
    title: "Song",
    genre: "Bass",
    color: "#ff7755",
    urn: "soundcloud:tracks:1",
    artistUrn: "soundcloud:users:1",
    profile: "https://soundcloud.com/nrn",
    url: "https://soundcloud.com/nrn/song",
    independent: false,
    embed: true,
  };
  const view = render(<Discovery tracks={[source]} />);
  await waitFor(() => assert.ok(handlers.has("READY")));
  handlers.get("READY")!();
  handlers.get("PLAY")!();
  handlers.get("PLAY_PROGRESS")!({ currentPosition: 92500 });
  await waitFor(() =>
    assert.equal(view.getByText("Heat").hasAttribute("disabled"), false),
  );
  fireEvent.click(view.getByText("Heat"));
  view.getByText("Heat saved at 1:32");
  handlers.get("PAUSE")!();
  await waitFor(() =>
    assert.ok(view.getByText("Heat").hasAttribute("disabled")),
  );
});
