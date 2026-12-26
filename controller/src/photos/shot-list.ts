import type { Game } from "../../../pipeline/src/snapshot/identity";
import { isRecord, requireNumber, requireString, requireStrings } from "../values";

export type Point = readonly [number, number, number];

/** The two games. Their pictures never share a folder. */

/** What the picture has to show. Without a character it is the place around the point. */
export interface Subject {
  character: string | null;
  /** Someone placed in the world, by the id in the snapshot. Null for the nearest one of the name. */
  id: string | null;
  point: Point;
  radius: number;
  /** Only the head and the chest of a character. */
  head: boolean;
}

export interface Around {
  /** The game takes the best of several. */
  angles: readonly number[];
  /** Null for the distance from which the subject fills the picture. */
  distance: number | null;
  /** The share of the picture that the subject takes without a distance. Less shows more around it. */
  fills: number;
  heights: readonly number[];
  aboveGround: number | null;
  turn: number;
  tilt: number;
}

/** One picture. `mod/src/Photos/PhotoShot.cs` explains the values. */
export interface Shot {
  name: string;
  map: string;
  position: Point | null;
  look: Point | null;
  around: Around | null;
  fov: number;
  hour: number;
  weather: string;
  width: number;
  height: number;
  samples: number;
  haze: number;
  exposure: number;
  /** The most stops that a hardly visible character or a dark place may add to it. */
  brighten: number;
  settle: number;
  hidePeople: boolean;
  /** Parts of the names of objects to leave out. */
  hide: readonly string[];
  /** A picture that is meant to be dark, such as one at night. */
  dark: boolean;
  subject: Subject;
}

/** Many small pictures of one subject, from each angle at each distance and height, with each turn. */
export interface Scout {
  shot: Omit<Shot, "position" | "look" | "around">;
  angles: readonly number[];
  distances: readonly (number | null)[];
  heights: readonly number[];
  turns: readonly number[];
  tilt: number;
  aboveGround: number | null;
}

export interface ShotList {
  game: Game;
  shots: Shot[];
  scouts: Scout[];
}

const FILLS = 0.85;

const SHARED = [
  "map",
  "fov",
  "hour",
  "weather",
  "width",
  "height",
  "samples",
  "haze",
  "exposure",
  "brighten",
  "settle",
  "hidePeople",
  "hide",
  "dark",
];

/** Reads a list and refuses whatever it doesn't know, because a misspelled setting would go unnoticed. */
export function parseShotList(value: unknown): ShotList {
  const list = record(value, "The list");
  onlyKeys(list, ["game", "defaults", "scoutDefaults", "shots", "scouts"], "The list");
  if (list.game !== "demo" && list.game !== "main")
    throw new Error('The list needs "game" with "demo" or "main".');
  const defaults = record(list.defaults, "defaults");
  onlyKeys(defaults, SHARED, "defaults");
  const scoutDefaults = record(list.scoutDefaults, "scoutDefaults");
  onlyKeys(scoutDefaults, SHARED, "scoutDefaults");
  const shots = array(list.shots, "shots").map((entry) => shot(entry, defaults));
  const scouts = array(list.scouts, "scouts").map((entry) =>
    scout(entry, { ...defaults, ...scoutDefaults }),
  );
  const names = [...shots.map(({ name }) => name), ...scouts.map((entry) => entry.shot.name)];
  const twice = names.find((name, index) => names.indexOf(name) !== index);
  if (twice !== undefined) throw new Error(`The list has "${twice}" twice.`);
  return { game: list.game, shots, scouts };
}

/** The views of a scout, one shot each. */
export function candidates(scout: Scout): Shot[] {
  const { shot, angles, distances, heights, turns, tilt, aboveGround } = scout;
  return distances.flatMap((distance) =>
    heights.flatMap((height) =>
      turns.flatMap((turn) =>
        angles.map((angle) => {
          const around = {
            angles: [angle],
            distance,
            fills: FILLS,
            heights: [height],
            aboveGround,
            turn,
            tilt,
          };
          return {
            ...shot,
            name: viewName(shot.name, around),
            position: null,
            look: null,
            around,
          };
        }),
      ),
    ),
  );
}

function viewName(scout: string, { angles, distance, heights, turn }: Around): string {
  const parts = [`a${angles[0]}`, `d${distance ?? "fit"}`, `h${heights[0]}`];
  return [scout, ...parts, ...(turn === 0 ? [] : [`t${turn}`])].join("-");
}

/** The shots with these names, where a scout's own name stands for all its views. All without names. */
export function chosen(shots: readonly Shot[], names: readonly string[]): Shot[] {
  if (names.length === 0) return [...shots];
  const fits = (shot: Shot, name: string) =>
    shot.name === name || (shot.around !== null && shot.name === viewName(name, shot.around));
  const missing = names.filter((name) => !shots.some((shot) => fits(shot, name)));
  if (missing.length > 0) throw new Error(`The list has no ${missing.join(", ")}.`);
  return shots.filter((shot) => names.some((name) => fits(shot, name)));
}

function shot(value: unknown, defaults: Record<string, unknown>): Shot {
  const given = record(value, "A shot");
  const name = nameOf(given.name);
  onlyKeys(given, ["name", "position", "look", "around", "subject", ...SHARED], name);
  if ((given.position === undefined) === (given.around === undefined))
    throw new Error(`"${name}" needs either "position" or "around".`);
  return {
    ...shared({ ...defaults, ...given }, name),
    position: given.position === undefined ? null : point(given.position, `${name} position`),
    look: given.look === undefined ? null : point(given.look, `${name} look`),
    around: given.around === undefined ? null : around(given.around, name),
  };
}

function scout(value: unknown, defaults: Record<string, unknown>): Scout {
  const given = record(value, "A scout");
  const name = nameOf(given.name);
  onlyKeys(
    given,
    [
      "name",
      "subject",
      "angles",
      "distances",
      "heights",
      "turns",
      "tilt",
      "aboveGround",
      ...SHARED,
    ],
    name,
  );
  return {
    shot: shared({ ...defaults, ...given }, name),
    angles: numbers(given.angles, `${name} angles`),
    distances:
      given.distances === undefined ? [null] : numbers(given.distances, `${name} distances`),
    heights: numbers(given.heights, `${name} heights`),
    turns: given.turns === undefined ? [0] : numbers(given.turns, `${name} turns`),
    tilt: degrees(given.tilt, `${name} tilt`),
    aboveGround: aboveGround(given.aboveGround, name),
  };
}

function shared(
  value: Record<string, unknown>,
  name: string,
): Omit<Shot, "position" | "look" | "around"> {
  const within = (key: string, low: number, high: number) => {
    const found = requireNumber(value[key], `${name} ${key}`);
    if (found < low || found > high)
      throw new Error(`${name} ${key} is ${found} and must lie from ${low} to ${high}.`);
    return found;
  };
  const flag = (key: string) => {
    const found = value[key];
    if (typeof found !== "boolean") throw new Error(`${name} ${key} must be true or false.`);
    return found;
  };
  const subject = record(value.subject, `${name} subject`);
  onlyKeys(subject, ["character", "id", "point", "radius", "head"], `${name} subject`);
  return {
    name,
    map: requireString(value.map, `${name} map`),
    weather: requireString(value.weather, `${name} weather`),
    fov: within("fov", 5, 120),
    hour: within("hour", 0, 23.99),
    width: within("width", 64, 7680),
    height: within("height", 64, 4320),
    samples: samples(value.samples, name),
    haze: within("haze", 0, 1),
    exposure: within("exposure", -5, 5),
    brighten: within("brighten", 0, 3),
    settle: within("settle", 0, 120),
    hidePeople: flag("hidePeople"),
    hide: requireStrings(value.hide, `${name} hide`),
    dark: flag("dark"),
    subject: {
      character:
        subject.character === undefined
          ? null
          : requireString(subject.character, `${name} subject character`),
      id: subject.id === undefined ? null : requireString(subject.id, `${name} subject id`),
      point: point(subject.point, `${name} subject point`),
      radius: requireNumber(subject.radius, `${name} subject radius`),
      head: head(subject, name),
    },
  };
}

/** `PictureMean.cs` holds the sums of four at most. */
function samples(value: unknown, name: string): number {
  if (value !== 1 && value !== 2 && value !== 4)
    throw new Error(`${name} samples must be 1, 2 or 4.`);
  return value;
}

function head(subject: Record<string, unknown>, name: string): boolean {
  if (subject.head === undefined) return false;
  if (subject.head !== true || subject.character === undefined)
    throw new Error(`${name} subject head can only be true, and only for a character.`);
  return true;
}

function around(value: unknown, name: string): Around {
  const given = record(value, `${name} around`);
  onlyKeys(
    given,
    ["angles", "distance", "fills", "heights", "aboveGround", "turn", "tilt"],
    `${name} around`,
  );
  return {
    angles: numbers(given.angles, `${name} around angles`),
    distance:
      given.distance === undefined
        ? null
        : requireNumber(given.distance, `${name} around distance`),
    fills: given.fills === undefined ? FILLS : requireNumber(given.fills, `${name} around fills`),
    heights: numbers(given.heights, `${name} around heights`),
    aboveGround: aboveGround(given.aboveGround, name),
    turn: degrees(given.turn, `${name} around turn`),
    tilt: degrees(given.tilt, `${name} around tilt`),
  };
}

function degrees(value: unknown, label: string): number {
  return value === undefined ? 0 : requireNumber(value, label);
}

function aboveGround(value: unknown, name: string): number | null {
  return value === undefined ? null : requireNumber(value, `${name} aboveGround`);
}

/** The name becomes a file name. */
function nameOf(value: unknown): string {
  const name = requireString(value, "The name of a shot");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name))
    throw new Error(`"${name}" must consist of small letters, digits and single hyphens.`);
  return name;
}

function point(value: unknown, label: string): Point {
  const [x, y, z, ...more] = numbers(value, label);
  if (x === undefined || y === undefined || z === undefined || more.length > 0)
    throw new Error(`${label} must be three numbers.`);
  return [x, y, z];
}

function numbers(value: unknown, label: string): number[] {
  const found = array(value, label).map((entry) => requireNumber(entry, label));
  if (found.length === 0) throw new Error(`${label} is empty.`);
  return found;
}

function array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be a list.`);
  return value as unknown[];
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${label} must be an object.`);
  return value;
}

function onlyKeys(value: Record<string, unknown>, known: readonly string[], label: string): void {
  const unknown = Object.keys(value).filter((key) => !known.includes(key));
  if (unknown.length > 0) throw new Error(`${label} has unknown settings: ${unknown.join(", ")}.`);
}
