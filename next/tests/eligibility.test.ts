import test from "node:test";
import assert from "node:assert/strict";
import { eligible } from "../lib/soundcloud/eligibility";
import { discover } from "../lib/soundcloud/discovery";
import { seed } from "../config/discovery";
function song(n: number) {
  const profile = n === 1 ? seed : "https://soundcloud.com/artist" + n;
  return {
    urn: "soundcloud:tracks:" + n,
    user: {
      urn: "soundcloud:users:" + n,
      username: "Artist " + n,
      permalink_url: profile,
    },
    title: "Song " + n,
    permalink_url: profile + "/track",
    access: "playable",
    sharing: "public",
    streamable: true,
    embeddable_by: "all",
  };
}
test("eligibility and playback fail closed", () => {
  const t = song(1);
  for (const change of [
    { access: "preview" },
    { policy: "SNIP" },
    { streamable: false },
    { sharing: "private" },
    { permalink_url: "https://example.org/a/b" },
    { access: undefined },
  ])
    assert.equal(eligible({ ...t, ...change }), null);
  assert.equal(eligible(t, true)?.embed, false);
  assert.equal(eligible(t, false, [t.urn])?.embed, false);
  assert.equal(eligible(t, true, [t.urn])?.embed, true);
  assert.equal(
    eligible({ ...t, embeddable_by: "none" }, true, [t.urn])?.embed,
    false,
  );
});
test("NRN seed, distinct artists, no invented independent status, no filler", async () => {
  for (const enough of [true, false]) {
    const picks = await discover(async (path, args) => {
      if (path === "/resolve") {
        assert.equal(args?.url, seed);
        return song(1).user;
      }
      if (path.includes("/users/")) return { collection: [song(1)] };
      if (path.endsWith("/related"))
        return [song(1), song(2), song(2), song(3)];
      return enough ? [song(4), song(5)] : [];
    });
    assert.equal(picks.length, enough ? 5 : 0);
    if (enough) {
      assert.equal(picks[0].profile, seed);
      assert.equal(new Set(picks.map((t) => t.artistUrn)).size, 5);
      assert.ok(picks.every((t) => !t.embed && !t.independent));
    }
  }
});
