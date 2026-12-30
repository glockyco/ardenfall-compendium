import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { gameOf, type BuildIdentity, type Game } from "../../../pipeline/src/snapshot/identity";
import { ControlCommandError } from "../control-types";
import { gameFolder, type GameSession, type SessionOptions, withGame } from "../session";
import {
  onlyKeys,
  requireList,
  requireNumber,
  requireRecord,
  requireString,
  requireStrings,
} from "../values";
import { readFile } from "node:fs/promises";
import { gameFootprint } from "./memory";
import { sha256, writeRecord } from "./record";

/** A place where a player stands, with the hours and the weathers to compare there. */
export interface Stand {
  name: string;
  map: string;
  /** A point above the ground that the player stands on. */
  above: readonly number[];
  /** In degrees, clockwise from north. */
  towards: number;
  /** In degrees above the horizon. */
  up: number;
  hours: readonly number[];
  /** Null for every weather that a player can have there. */
  weathers: readonly string[] | null;
}

export interface StandList {
  game: Game;
  stands: Stand[];
}

export function parseStands(value: unknown): StandList {
  const list = requireRecord(value, "The list");
  onlyKeys(list, ["game", "stands"], "The list");
  if (list.game !== "demo" && list.game !== "main")
    throw new Error('The list needs "game" with "demo" or "main".');
  const numbers = (found: unknown, label: string) =>
    requireList(found, label).map((entry) => requireNumber(entry, label));
  return {
    game: list.game,
    stands: requireList(list.stands, "stands").map((entry) => {
      const given = requireRecord(entry, "A stand");
      const name = requireString(given.name, "The name of a stand");
      onlyKeys(given, ["name", "map", "above", "towards", "up", "hours", "weathers"], name);
      return {
        name,
        map: requireString(given.map, `${name} map`),
        above: numbers(given.above, `${name} above`),
        towards: requireNumber(given.towards, `${name} towards`),
        up: requireNumber(given.up, `${name} up`),
        hours: numbers(given.hours, `${name} hours`),
        weathers:
          given.weathers === undefined ? null : requireStrings(given.weathers, `${name} weathers`),
      };
    }),
  };
}

/** How far a picture is from what the player saw. Everything counts from 0 to 255 but the shares. */
export interface Difference {
  /** The mean brightness of our picture less that of the screen. */
  brighter: number;
  /**
   * The mean difference of the colours after both were made small. Leaves, waves and clouds move between the two
   * pictures, and in the small ones that evens out.
   */
  colours: number;
  /** The share of nearly white pixels in the upper third of the screen, and of our picture. */
  white: readonly [number, number];
}

/** A player notices no smaller one, and two pictures of the same moving world differ as much. */
const MOST_BRIGHTER = 4;
const MOST_COLOURS = 6;

export function isAlike({ brighter, colours }: Difference): boolean {
  return Math.abs(brighter) <= MOST_BRIGHTER && colours <= MOST_COLOURS;
}

export async function difference(seen: string, taken: string): Promise<Difference> {
  const small = (file: string) =>
    sharp(file).removeAlpha().resize(64, 36, { fit: "fill" }).raw().toBuffer();
  const [one, other] = await Promise.all([small(seen), small(taken)]);
  let colours = 0;
  let brighter = 0;
  for (let at = 0; at < one.length; at++) {
    const by = other[at]! - one[at]!;
    colours += Math.abs(by);
    brighter += by * [0.2126, 0.7152, 0.0722][at % 3]!;
  }
  return {
    brighter: brighter / (one.length / 3),
    colours: colours / one.length,
    white: [await whiteAbove(seen), await whiteAbove(taken)],
  };
}

async function whiteAbove(file: string): Promise<number> {
  const { data, info } = await sharp(file)
    .removeAlpha()
    .resize(240)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = info.width * Math.floor(info.height / 3);
  let white = 0;
  for (let at = 0; at < 3 * pixels; at += 3)
    if (Math.min(data[at]!, data[at + 1]!, data[at + 2]!) > 244) white++;
  return white / pixels;
}

interface Proof {
  file: string;
  sha256: string;
}

interface Pair extends Difference {
  name: string;
  hour: number;
  weather: string;
  alike: boolean;
  seen: Proof;
  taken: Proof;
  /** Both side by side, the screen of the player at the left. */
  sheet: string;
}

interface Comparison {
  game: Game;
  build: BuildIdentity;
  pairs: Pair[];
  failures: { name: string; hour: number; weather: string; failure: string }[];
}

export interface CompareOptions extends SessionOptions {
  list: StandList;
  /** The name of the folder. An existing one goes on with the pairs that it lacks. */
  run: string;
  stopAbove?: number;
}

const COMPARISON = "comparison.json";

/** Shows for each stand, hour and weather that a picture is what the player's own screen shows. */
export function compareWithPlayer(options: CompareOptions) {
  return withGame(
    options,
    [
      ["photos.enter", "job"],
      ["photos.see", "job"],
      ["photos.take", "job"],
    ],
    (session) => runComparison(options, session),
  );
}

async function runComparison(options: CompareOptions, { build, jobs, log, takeOver }: GameSession) {
  takeOver();
  const game = gameOf(build);
  if (game !== options.list.game)
    throw new Error(`The list is for the game "${options.list.game}", but "${game}" runs.`);
  const folder = join(resolve(options.outputBaseDir), "photos", game, options.run);
  await mkdir(folder, { recursive: true });
  const record = await openComparison(folder, game, build);
  await jobs.run("photos.enter", {});
  let peak = 0;
  let left = 0;

  for (const stand of options.list.stands) {
    // The first look at a place says which weathers it has.
    const weathers = [...(stand.weathers ?? ["clear"])];
    for (let at = 0; at < weathers.length; at++) {
      for (const hour of stand.hours) {
        const weather = weathers[at]!;
        const isKnown = record.pairs.some(
          (pair) => pair.name === stand.name && pair.hour === hour && pair.weather === weather,
        );
        if (isKnown && !(stand.weathers === null && at === 0)) continue;
        if (options.stopAbove !== undefined && peak > options.stopAbove) {
          left++;
          continue;
        }
        const name = `${stand.name}-${hour}-${weather}`;
        const file = (kind: string) => join(folder, `${name}-${kind}`);
        try {
          const { output: seen } = await jobs.run("photos.see", {
            stand: {
              file: gameFolder(file("player.png")),
              map: stand.map,
              above: stand.above,
              towards: stand.towards,
              up: stand.up,
              hour,
              weather,
            },
          });
          if (stand.weathers === null && at === 0)
            for (const other of requireStrings(seen.weathers, "photos.see weathers"))
              if (other !== seen.weather && !weathers.includes(other)) weathers.push(other);
          await jobs.run("photos.take", {
            shot: {
              file: gameFolder(file("picture.png")),
              map: stand.map,
              position: seen.position,
              look: seen.look,
              around: null,
              fov: seen.fov,
              hour,
              weather,
              width: seen.width,
              height: seen.height,
              samples: 1,
              // Exactly as the player has it.
              bestQuality: false,
              haze: 1,
              exposure: 0,
              brighten: 0,
              hidePeople: false,
              hide: [],
              settle: 0,
              subject: { character: null, id: null, point: seen.look, radius: 5, head: false },
            },
          });
          const found = await difference(file("player.png"), file("picture.png"));
          const pair: Pair = {
            name: stand.name,
            hour,
            weather,
            ...found,
            alike: isAlike(found),
            seen: await proof(`${name}-player.png`, folder),
            taken: await proof(`${name}-picture.png`, folder),
            sheet: `${name}-pair.jpg`,
          };
          await sideBySide(file("player.png"), file("picture.png"), join(folder, pair.sheet));
          record.pairs = [...record.pairs.filter(({ sheet }) => sheet !== pair.sheet), pair];
          log({ phase: "compare", status: "completed", place: stand.name, hour, weather, ...found, alike: pair.alike }); // prettier-ignore
        } catch (error) {
          // The game answered and refused. Anything else means that it no longer answers.
          if (!(error instanceof ControlCommandError)) throw error;
          record.failures.push({ name: stand.name, hour, weather, failure: error.message });
          log({ phase: "compare", status: "failed", place: stand.name, hour, weather, error: error.message }); // prettier-ignore
        }
        await writeRecord(folder, COMPARISON, record);
        peak = (await (options.measure ?? gameFootprint)()).total;
      }
    }
  }
  const unlike = record.pairs.filter(({ alike }) => !alike).length;
  return { folder, pairs: record.pairs.length, unlike, failed: record.failures.length, left };
}

async function proof(file: string, folder: string): Promise<Proof> {
  return { file, sha256: await sha256(join(folder, file)) };
}

async function sideBySide(one: string, other: string, to: string): Promise<void> {
  const { width, height } = await sharp(one).metadata();
  const gap = 8;
  await sharp({ create: { width: 2 * width + gap, height, channels: 3, background: "#ffffff" } })
    .composite([
      { input: one, left: 0, top: 0 },
      { input: other, left: width + gap, top: 0 },
    ])
    .jpeg({ quality: 90 })
    .toFile(to);
}

async function openComparison(
  folder: string,
  game: Game,
  build: BuildIdentity,
): Promise<Comparison> {
  let text: string;
  try {
    text = await readFile(join(folder, COMPARISON), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return { game, build, pairs: [], failures: [] };
  }
  const found = JSON.parse(text) as Comparison;
  if (JSON.stringify(found.build) !== JSON.stringify(build))
    throw new Error(`${folder} compares pictures of another build. Take a new folder.`);
  return { ...found, failures: [] };
}
