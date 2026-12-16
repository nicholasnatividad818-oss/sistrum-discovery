export type Track = {
  title: string;
  artist: string;
  genre: string;
  color: string;
  root: number;
  tempo: number;
};
export const duration = 24;
// Render short original previews locally, only after the listener requests playback.
export function preview(index: number, track: Track) {
  const { root, tempo } = track,
    rate = 22050,
    size = duration * rate;
  const data = new ArrayBuffer(44 + size * 2),
    v = new DataView(data);
  const str = (offset: number, s: string) =>
    [...s].forEach((c, i) => v.setUint8(offset + i, c.charCodeAt(0)));
  const word = (offset: number, n: number) => v.setUint16(offset, n, true);
  const long = (offset: number, n: number) => v.setUint32(offset, n, true);
  str(0, "RIFF");
  long(4, 36 + size * 2);
  str(8, "WAVEfmt ");
  long(16, 16);
  word(20, 1);
  word(22, 1);
  long(24, rate);
  long(28, rate * 2);
  word(32, 2);
  word(34, 16);
  str(36, "data");
  long(40, size * 2);
  const wave = (x: number) => Math.sin(Math.PI * 2 * x);
  for (let i = 0; i < size; i++) {
    const t = i / rate,
      beat = (t * tempo) / 60,
      b = beat % 1,
      s = (beat * 2) % 1;
    const f =
      root * [1, 1.1892, 0.74915, 0.8909][(Math.floor(beat / 4) + index) % 4];
    const note = [2, 3, 4, 6, 8, 4, 3, 4][
      (Math.floor(beat * 2) * (index + 1)) % 8
    ];
    const kick = wave(49 * b + 2 * (1 - Math.exp(-32 * b))) * Math.exp(-10 * b);
    const bass = wave(t * f) * Math.sin(Math.PI * b);
    const bell =
      (wave(t * f * note) + 0.28 * wave(t * f * note * 2.003)) *
      Math.sin(Math.PI * s) *
      Math.exp(-2 * s);
    const pad =
      (wave(t * f * 2) + wave(t * f * 3.005)) *
      Math.sin((Math.PI * (beat % 4)) / 4);
    const hat = wave(t * 6123 + wave(t * 3277) * 4) * Math.exp(-30 * s);
    const sample =
      0.23 * bass +
      0.105 * pad +
      0.25 * bell +
      (t > 8 || index === 2 ? 0.35 * kick + 0.07 * hat : 0);
    v.setInt16(
      44 + 2 * i,
      Math.round(sample * 29000 * Math.min(1, t * 20, (duration - t) * 8)),
      true,
    );
  }
  return new Blob([data], { type: "audio/wav" });
}

export const demoTracks: Track[] = [
  {
    title: "Afterglow",
    artist: "Vela North",
    genre: "Liquid house",
    color: "#ff8255",
    root: 55,
    tempo: 120,
  },
  {
    title: "Glass Tides",
    artist: "Mori Vale",
    genre: "Downtempo",
    color: "#70e3d1",
    root: 65.406,
    tempo: 90,
  },
  {
    title: "Nocturne 03",
    artist: "Cobalt Fern",
    genre: "Breakbeat",
    color: "#ab97ff",
    root: 49,
    tempo: 140,
  },
  {
    title: "Low Orbit",
    artist: "Aster District",
    genre: "Leftfield bass",
    color: "#e7ed74",
    root: 41.203,
    tempo: 110,
  },
  {
    title: "Soft Static",
    artist: "Lumi Sora",
    genre: "Ambient dub",
    color: "#fc88bc",
    root: 73.416,
    tempo: 80,
  },
];
