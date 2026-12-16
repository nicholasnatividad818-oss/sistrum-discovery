import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import Discovery from "../components/Discovery";
import { preview, tracks, duration } from "../fixtures/tracks";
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
  const view = render(<Discovery />);
  assert.equal(document.querySelector("audio"), null);
  fireEvent.click(view.getByText("Sign in with demo email"));
  assert.equal(document.querySelector("audio"), null);
  fireEvent.click(view.getByText("Open demo link"));
  return view;
}
test("five artists and five 24-second PCM previews", async () => {
  assert.equal(new Set(tracks.map((t) => t.artist)).size, 5);
  const sounds = new Set();
  for (let i = 0; i < 5; i++) {
    const data = Buffer.from(await preview(i).arrayBuffer());
    assert.equal(data.toString("ascii", 0, 4), "RIFF");
    assert.equal(data.length, 44 + duration * 22050 * 2);
    sounds.add(data.subarray(100, 300).toString("hex"));
  }
  assert.equal(sounds.size, 5);
});
test("gate, error recovery, mark, reload, restore, remove, finish and sign out", async (t) => {
  t.after(cleanup);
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
  cleanup();
  v = render(<Discovery />);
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
  fireEvent.click(v.getByLabelText("Sign out"));
  assert.equal(document.querySelector("audio"), null);
  assert.equal(sessionStorage.length, 0);
});
test("expired session removes the player and private journal", (t) => {
  t.after(cleanup);
  sessionStorage.clear();
  const v = login();
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 1801000);
  fireEvent(document, new window.Event("visibilitychange"));
  v.getByText(/Session expired/);
  assert.equal(document.querySelector("audio"), null);
  assert.equal(v.queryByText(/Saved \(/), null);
});
