// Whether the site tells of everything that a player can use in the world. The pipeline lists it in `things.json` and
// leaves open what no document tells. That stands on the map, or on a page in words of our own, or somebody decided
// against it here.
import type { Thing } from "../../pipeline/src/publish/things.ts";
import type { Inside, MarkRow } from "../src/lib/full/marks.ts";

/** Things without a mark that share an answer, each by its name and where it stands. */
interface Decided {
  things: readonly (readonly [name: string, x: number, z: number])[];
  /** The page that tells of them, and the words by which a reader finds them there. */
  on?: readonly [page: string, words: string];
  /** Why no page does. */
  why?: string;
}

export const decided: readonly Decided[] = [
  { things: [["Small Gap", -3229.9, 3789.9]], on: ["places/bubbledew-cavern.html", "Small Gap"] },
  { things: [["Small Gap", -250.9, -928.3]], on: ["places/sinang-hollow.html", "Small Gap"] },
  { things: [["Heavy Board", -278.9, -979.5]], on: ["places/sinang-hollow.html", "Heavy Board"] },
  {
    things: [
      ["Strange Cavern", -526.8, -1209.7],
      ["Strange Cavern", -583.9, -1158.8],
    ],
    on: ["places/strange-cavern.html", "Narrow opening"],
  },
  {
    things: [["Vent", -157.7, -1049.4]],
    on: ["quests/between-a-rock-and-a-hard-place.html", "the vent"],
  },
  {
    things: [
      ["Restore Health", 2588, -958],
      ["Chest", -3127.1, 3784.6],
      ["Chest", -289.1, -1003.8],
      ["Crate", -3364.2, -692],
      ["Crate", -254.1, -1165.1],
      ["Crate", -195, -1147.2],
      ["Crate", -154.8, -1166.1],
      ["Shell Amulet", -3207.5, 3732.3],
      ["Potent Seashell", -276.5, -1170.8],
      ["Seashell", -275.9, -1170.2],
      ["Byo Pearl", -246.2, -1158.7],
      ["Pearl Lichen", -205.4, -984.5],
      ["Hole to Bisawa", -3406.8, -679.5],
    ],
    why: "It may be in reach, but nobody has got there in the game yet. A play record brings it onto the site.",
  },
  {
    things: [
      ["Rusted Dagger", -374.9, -1086.7],
      ["Byo Pearl", -269.3, -1188.5],
      ["Byo Pearl", -126.8, -1118.5],
      ["Rusty Key", -231.9, -1026.8],
      ["Pearl Lichen", -233.2, -1023.1],
      ["Pearl Lichen", -229.6, -1025.7],
    ],
    why: "It lies in the rock or the ground, closed in on all sides by the shapes that stop a player.",
  },
  {
    things: [
      ["Wooden Jar", -148.5, -1056.9],
      ["Jelly Rot", -148.3, -1056.5],
      ["Jelly Rot", -148.1, -1056.7],
    ],
    why: "Cheap goods in a villager's house. The pages have others like them, and nobody looks for one more.",
  },
];

/** The guides give a spot in tenths of a metre, sometimes cut off where the export rounds. */
const CLOSE = 0.2;
const isAt = (x: number, z: number, [atX, atZ]: readonly [number, number]) =>
  Math.abs(x - atX) < CLOSE && Math.abs(z - atZ) < CLOSE;

/** Everything that a player can use and that the site says nothing of, and every decision that is out of date. */
export function untold(
  things: readonly Thing[],
  world: readonly MarkRow[],
  insides: readonly Inside[],
  pages: ReadonlyMap<string, string>,
  decisions: readonly Decided[] = decided,
): string[] {
  const marks = {
    world: world.flatMap(({ spots }) => spots),
    interior: insides.flatMap(({ rows }) => rows.flatMap(({ spots }) => spots)),
  };
  const left = new Set(decisions.flatMap((one) => one.things));
  const found: string[] = [];
  for (const { kind, name, spot, is, why } of things) {
    if (is !== "open") continue;
    const fits = ([other, ...at]: Decided["things"][number]) =>
      other === name && isAt(spot.x, spot.z, at);
    const own = decisions.find((one) => one.things.some(fits));
    for (const one of own?.things.filter(fits) ?? []) left.delete(one);
    const [page, words] = own?.on ?? [];
    const isTold = page !== undefined && pages.get(page)?.includes(words!) === true;
    if (own?.why || isTold || marks[spot.map].some((at) => isAt(spot.x, spot.z, at))) continue;
    const where = `${spot.map} ${spot.x}, ${spot.y}, ${spot.z}`;
    found.push(`nothing tells of the ${kind} ${name} at ${where}${why ? `. ${why}` : ""}`);
  }
  for (const [name, ...at] of left)
    found.push(`things.ts decides about ${name} at ${at.join(", ")}, which nothing uses`);
  return found;
}
