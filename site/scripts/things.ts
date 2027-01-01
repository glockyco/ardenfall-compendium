// Whether the site tells of everything that a player can use in the world. The pipeline lists in `things.json` what no
// document tells of. That stands on the map, or on a page in words of our own, or somebody decided against it here.
// `build.ts` stops at anything else, so an update of the game can't bring something in silence.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Thing } from "../../pipeline/src/publish/things.ts";
import type { Inside, MarkRow } from "../src/lib/full/marks.ts";
import { dataOf, worldRows } from "./compare.ts";

/** Things without a mark that share an answer. */
interface Decided {
  /** Each by its name and where it stands. A name alone means every thing of that name, also those of an update. */
  things: readonly (readonly [name: string, x: number, z: number] | readonly [name: string])[];
  /** The page that tells of them, and the words by which a reader finds them there. */
  on?: readonly [page: string, words: string];
  /** Why no page does. */
  why?: string;
}

export const decided: readonly Decided[] = [
  {
    things: [["Bloodbound Heart", -525.4, -903.1]],
    on: ["places/shattered-sanctum.html", "Bloodbound Heart"],
  },
  {
    things: [["Bloodbound Heart", -71, 113]],
    on: ["places/lost-vein.html", "Bloodbound Heart"],
  },
  {
    things: [["Bloodbound Heart", 158, -217.6]],
    on: ["places/sharabyu-ruins.html", "Bloodbound Heart"],
  },
  {
    things: [
      ["Small Gap", -541.1, -896.4],
      ["Small Gap", -540.4, -904.7],
      ["Small Gap", -538.4, -898.3],
      ["Small Gap", -538.2, -902.3],
    ],
    on: ["places/shattered-sanctum.html", "Small Gap"],
  },
  {
    things: [["Small Gap", -250.9, -928.3]],
    on: ["places/sinang-hollow.html", "Small Gap"],
  },
  {
    things: [["Small Gap", 18.9, -704]],
    on: ["places/small-cavern-in-arawasi-crags.html", "Small Gap"],
  },
  {
    things: [["Small Gap", 145.1, -1025.6]],
    on: ["places/chasm.html", "Small Gap"],
  },
  {
    things: [["Small Gap", -3229.9, 3789.9]],
    on: ["places/bubbledew-cavern.html", "narrow gap"],
  },
  {
    things: [
      ["Wazumo Hole", -2874.2, 3080.5],
      ["Wazumo Hole", -2865.5, 3225],
    ],
    on: ["places/wazumo-ruin.html", "crawl through the holes"],
  },
  {
    things: [
      ["Strange Cavern", -526.8, -1209.7],
      ["Strange Cavern", -583.9, -1158.8],
    ],
    on: ["places/suromi-southern-coast.html", "narrow opening"],
  },
  {
    things: [
      ["Loose Ground", 2721.9, 4018.6],
      ["TeleportPit", 2722, 4018.6],
    ],
    on: ["places/itsaru-burrow.html", "Loose Ground"],
  },
  {
    things: [["Rope Anchor", -468.2, -484]],
    on: ["items/yanaki-hair-rope.html", "Rope Anchor"],
  },
  {
    things: [["Heavy Board", -278.9, -979.5]],
    on: ["places/sinang-hollow.html", "Heavy Board"],
  },
  {
    things: [["Strange Bag", 74.9, -1045.1]],
    on: ["items/strange-package.html", "Strange Bag"],
  },
  {
    things: [["Plaque of Gunozabyu", 97.6, -1018.3]],
    on: ["places/gunozabyu-temple.html", "donate 5 Diyuul"],
  },
  {
    things: [["Torch of Shinwa Plaque", -365.8, -223]],
    on: ["places/utsu-ara-watchtower.html", "the hollow temples"],
  },
  {
    things: [["Notice: Southern Wing Closed", 20.2, -576.5]],
    on: ["places/asagyashu-arohari-ruins.html", "stopped paying for it"],
  },
  {
    things: [
      ["Vent", -157.7, -1049.4],
      ["Bubble lift", -157.7, -1049.4],
    ],
    on: ["quests/between-a-rock-and-a-hard-place.html", "the vent"],
  },
  {
    things: [
      ["Vent", -125.5, -956.7],
      ["Bubble lift", -125.5, -956.7],
    ],
    on: ["quests/disenchanted.html", "The vent"],
  },
  {
    things: [["Lantern Mechanism", 96.9, -1120.8]],
    on: ["quests/beneath-the-beacons-glow.html", "Put both parts into the Beacon"],
  },
  {
    things: [
      ["Levitation", -16.2, -576.5],
      ["Levitation", -15.6, -576.7],
    ],
    on: ["quests/dying-light.html", "you get Levitation again"],
  },
  {
    things: [
      ["Notice: Northern Wing Closed", 31.4, -558.1],
      ["Notice: Asagyashu Spire Closed", -14.5, -566.9],
    ],
    why: "They say the same as the page of the temple: fewer pilgrims come, and its parts close.",
  },
  {
    things: [
      ["Sign", -444.8, -538.9],
      ["Sign", -181.1, -194.8],
    ],
    why: "The Arakasha destroyed a patch of Wirshi Gyar, and nobody in the game says what that is.",
  },
  {
    things: [
      ["Wish Charm", -266.2, -417.4],
      ["Wish Charm", -265.9, -417.2],
      ["Wish Charm", -265.3, -416.6],
      ["Wish Charm", -264.6, -416],
      ["Wish Charm", -264, -415.1],
    ],
    why: "The wishes of villagers, and a place for a charm of the player. None gives anything, and the quest tells of the charm.",
  },
  {
    things: [["PlayerEnterRumorVolume"]],
    why: "People remark that they saw the player flying or climbing there. It has no other effect.",
  },
  {
    things: [
      ["Sazziad Water Cactus", 88.9, -1106],
      ["Wet", -311, -374.9],
    ],
    why: "A plant and a basin that only make the player wet or clean.",
  },
  {
    things: [
      ["Throwing Potion of Blinding", 1237, 2544.4],
      ["Dark Steel Throwing Blade", 1237.4, 2546.1],
      ["Tsaru Root Longbow", 1238.1, 2549],
      ["Ryoshi Sako's Shortbow", 1239.3, 2545],
      ["Shell Dagger", 1241.6, 2547.1],
      ["Crimson Marrow Greataxe", 1245.2, 2549.3],
    ],
    why: "They lie in an unfinished part of the game, whose plaque has the text of a placeholder.",
  },
  {
    things: [["JumpPad"], ["DamageTrigger"]],
    why: "Winds that throw a player up, each with a zone at the same spot. Nobody has tried one in the full game yet.",
  },
  {
    things: [["SpawningWhirlpool"]],
    why: "Nobody has measured a whirlpool in the full game yet. TASKS.md has it.",
  },
  {
    things: [
      ["Enhance Intelligence", 2461.9, 24.1],
      ["Enhance Intelligence", -452.3, 72],
      ["Enhance Intelligence", -451.9, 78.2],
      ["Enhance Intelligence", -451, 72.5],
      ["Enhance Intelligence", -442.9, 98.2],
      ["Jump", -3164.9, 3816.7],
      ["Jump", -3161.2, 3793.9],
      ["Jump", -3155.6, 3809.8],
      ["Jump", -3154.1, 3802.9],
      ["Jump", -3147.9, 3806.6],
      ["Jump", -3144.8, 3814.3],
      ["Jump", -3143, 3827],
      ["Restore Health", -2918.7, 3197.2],
      ["Restore Health", 2588, -958],
      ["Restore Health", 2601.9, -782],
      ["Restore Health", 2606.3, -884.1],
      ["Restore Mana", 1629.9, 3668.2],
      ["Restore Mana", 1635.8, 3657.4],
      ["Restore Mana", 2705.2, 4015.4],
      ["Restore Mana", -351.4, -843.5],
      ["Speed", 2612.6, -875.5],
    ],
    why: "Sparks. Nobody has seen one work in the full game yet. TASKS.md has them.",
  },
];

/** The guides give a spot in tenths of a metre, sometimes cut off where the export rounds. */
const CLOSE = 0.2;
const WANTED =
  "Show it on the map or tell of it on a page, or add it to `decided` in site/scripts/things.ts with that page or with the reason why no page needs it.";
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
      other === name && (at.length === 0 || isAt(spot.x, spot.z, at));
    const own = decisions.find((one) => one.things.some(fits));
    for (const one of own?.things.filter(fits) ?? []) left.delete(one);
    const [page, words] = own?.on ?? [];
    const isTold = page !== undefined && pages.get(page)?.includes(words!) === true;
    if (own?.why || isTold || marks[spot.map].some((at) => isAt(spot.x, spot.z, at))) continue;
    const where = `${spot.map} ${spot.x}, ${spot.y}, ${spot.z}`;
    const wanted = page === undefined ? WANTED : `${page} no longer has the words "${words}".`;
    found.push(
      `Nothing tells of the ${kind} ${name} at ${where}${why ? ` (${why})` : ""}. ${wanted}`,
    );
  }
  for (const [name, ...at] of left)
    found.push(`site/scripts/things.ts decides about ${name}${at.length > 0 ? ` at ${at.join(", ")}` : ""}, which is gone or has moved. Correct or remove that line.`); // prettier-ignore
  return found;
}

/** The same for a finished site of the game. */
export async function undecided(build: string, documents: string): Promise<string[]> {
  const read = (path: string) => readFile(join(build, path), "utf8");
  const json = async (path: string) => JSON.parse(await read(path)) as unknown;
  const pages = new Map<string, string>();
  for (const { on } of decided) if (on) pages.set(on[0], await read(on[0]));
  return untold(
    JSON.parse(await readFile(join(documents, "things.json"), "utf8")) as Thing[],
    worldRows(dataOf(await read("map.html")), (await json("map/marks.json")) as MarkRow[]),
    (await json("map/interiors.json")) as Inside[],
    pages,
  );
}
