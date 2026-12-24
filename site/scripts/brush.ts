// Draws the dry brush strokes in src/lib/assets. They are masks,
// so a page gives them their colour. The same numbers always draw the same strokes.
//
//   bun run --cwd site brush
import { join } from "node:path";

const assets = join(import.meta.dirname, "../src/lib/assets");

/** Repeatable random numbers from 0 to 1. */
function dice(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const n = (value: number) => String(Math.round(value * 10) / 10);

/** One bristle: a long, thin, pointed streak. */
const streak = (x: number, y: number, long: number, thick: number, tilt: number) =>
  `M${n(x)} ${n(y)}q${n(long * 0.3)} ${n(tilt * 0.3 - thick)} ${n(long)} ${n(tilt)}` +
  `q${n(long * -0.55)} ${n(thick * 1.1)} ${n(-long)} ${n(-tilt)}z`;

/** The torn upper edge of a painted area. It repeats sideways without a seam. */
function edge(width: number, height: number, streaks: number, seed: number) {
  const roll = dice(seed);
  const swells = Array.from({ length: 14 }, () => height * (0.7 + roll() * 0.14));
  let path = `M0 ${height}`;
  for (let i = 0; i <= swells.length; i++)
    path += `L${n((i * width) / swells.length)} ${n(swells[i % swells.length] ?? 0)}`;
  path += `V${height}z`;
  // The brush ran dry in some places and was full in others.
  const reach = (x: number) => {
    const turn = (x / width) * Math.PI * 2;
    return 0.62 + 0.24 * Math.sin(turn * 2 + 1) + 0.16 * Math.sin(turn * 5 + 4);
  };
  for (let i = 0; i < streaks; i++) {
    const x = roll() * width;
    const rise = Math.min(1, roll() ** 0.8 * reach(x));
    const long = (120 + roll() * 460) * (1 - rise * 0.55);
    const y = height * (0.8 - rise * 0.76);
    const thick = (1.4 + roll() * 3.4) * (1 - rise * 0.45);
    const tilt = (roll() - 0.5) * 5;
    path += streak(x, y, long, thick, tilt);
    if (x + long > width) path += streak(x - width, y, long, thick, tilt);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"><path d="${path}"/></svg>`;
}

/** A ring painted in one go, open where the brush ran dry. */
function ring(streaks: number, seed: number) {
  const roll = dice(seed);
  const at = (turn: number, radius: number) =>
    `${n(100 + Math.cos(turn) * radius)} ${n(100 + Math.sin(turn) * radius)}`;
  const arc = (from: number, sweep: number, radius: number, thick: number) => {
    const turns = Array.from({ length: 9 }, (_, i) => i / 8);
    const side = (sign: number) =>
      turns.map((t) => at(from + sweep * t, radius + sign * thick * Math.sin(Math.PI * t) ** 0.7));
    return `M${[...side(1), ...side(-1).reverse()].join("L")}z`;
  };
  // The body swells in the middle of the stroke and thins out at both ends.
  const start = -0.95;
  const whole = Math.PI * 2 - 0.5;
  let path = "";
  const parts = 40;
  const outside: string[] = [];
  const inside: string[] = [];
  for (let i = 0; i <= parts; i++) {
    const t = i / parts;
    const thick = 5.6 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.03)) ** 0.42;
    const radius = 87 + Math.sin(t * 9) * 0.7;
    outside.push(at(start + whole * t, radius + thick + roll() * 0.7));
    inside.unshift(at(start + whole * t, radius - thick - roll() * 0.7));
  }
  path += `M${[...outside, ...inside].join("L")}z`;
  for (let i = 0; i < streaks; i++) {
    const side = roll() < 0.6 ? 1 : -1;
    const radius = 86 + side * (5 + roll() * 7);
    path += arc(
      start - 0.25 + roll() * (whole + 0.3),
      0.25 + roll() * 0.8,
      radius,
      0.4 + roll() * 1.1,
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="${path}"/></svg>`;
}

const stroke = edge(1600, 80, 150, 4711);
await Bun.write(join(assets, "brush-edge.svg"), stroke);
// The same stroke along the right side of an area. Browsers don't agree on a mask that a page turns.
await Bun.write(
  join(assets, "brush-side.svg"),
  stroke
    .replace('viewBox="0 0 1600 80"', 'viewBox="0 0 80 1600"')
    .replace("<path ", '<path transform="translate(80 0) rotate(90)" '),
);
await Bun.write(join(assets, "brush-ring.svg"), ring(46, 90210));
