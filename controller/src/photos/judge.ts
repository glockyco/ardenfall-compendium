import sharp from "sharp";
import type { Shot } from "./shot-list";

/** What the game says about a picture. `mod/src/Photos/PhotoShot.cs` explains the values. */
export interface Taken {
  position: readonly number[];
  look: readonly number[];
  inFrame: number;
  visible: number;
  hiddenBy: string | null;
  /** The share of a character's pixels that nothing hides, not even grass. Null for a place. */
  shown: number | null;
  /** Null unless the shot asks for the head. */
  headShown: boolean | null;
  /** The share of the picture that other people take. */
  others: number;
  clearance: number | null;
  insideSomething: boolean;
  /** Of the angles to choose from. */
  angle: number | null;
  height: number | null;
  /** How empty the background is, from 0 to 1. */
  open: number | null;
  steady: boolean;
  /** The parts of the frozen picture that still changed, and their middle from the top left corner. */
  moving: { parts: number; of: number; x: number; y: number } | null;
  /** The game's own books after the picture, in megabytes. */
  memory: Record<string, unknown>;
  cellsLoaded: boolean;
  people: readonly string[];
  region: string | null;
  weather: string | null;
  /** The weathers that a player can have there. */
  weathers: readonly string[];
  milliseconds: number;
}

/** The brightness of a picture, from 0 to 255. */
export interface Light {
  mean: number;
  /** The standard deviation. A picture of one colour has none. */
  contrast: number;
  /** The share of nearly black pixels. */
  black: number;
  /** The share of pixels that are nearly white and have no colour. */
  white: number;
}

const DARKEST = 32;
const BRIGHTEST = 220;
const FLATTEST = 12;
const MOST_BLACK = 0.6;
/** The brightest sky with clouds stays at half of it, and pictures with broken light lie above 0.9. */
/** Clouds reach a quarter. More is fog or a wall of light. */
const MOST_WHITE = 0.28;
/** Closer than this, a leaf or a wall fills the picture. */
const NEAREST = 0.8;
const LEAST_SHOWN = 0.6;
/** In a portrait. More of someone else draws the eye away from the person. */
const MOST_OTHERS = 0.08;

/** Everything that speaks against a picture. A person still has to look at the ones without a problem. */
export function problems(
  shot: Pick<Shot, "dark" | "weather" | "subject">,
  taken: Taken,
  light: Light,
) {
  const found: string[] = [];
  if (!taken.cellsLoaded) found.push("Parts of the world were still loading.");
  if (taken.moving !== null)
    found.push(
      `${taken.moving.parts} of ${taken.moving.of} parts still changed, around ${percent(taken.moving.x)} from the left and ${percent(taken.moving.y)} from the top.`,
    );
  if (taken.inFrame < 0.6) found.push(`Only ${percent(taken.inFrame)} of the subject is in it.`);
  else if (taken.visible < 0.5)
    found.push(
      `${percent(1 - taken.visible)} of the subject is hidden by ${taken.hiddenBy ?? "something"}.`,
    );
  if (taken.shown !== null && taken.shown < LEAST_SHOWN)
    found.push(
      `Only ${percent(taken.shown)} of the subject can be seen, for example because of grass.`,
    );
  if (shot.subject.head) {
    if (taken.headShown !== true)
      found.push("The head isn't in the picture, or something hides it.");
    if (taken.others > MOST_OTHERS) found.push(`Other people take ${percent(taken.others)} of it.`);
  }
  if (taken.insideSomething) found.push("The camera stands inside something.");
  else if (taken.clearance !== null && taken.clearance < NEAREST)
    found.push(`Something is ${taken.clearance.toFixed(2)} m in front of the camera.`);
  // `clear` is the weather that the mod finds for the region.
  if (shot.weather !== "clear" && taken.weather !== shot.weather)
    found.push(`The weather is ${taken.weather ?? "unknown"}.`);
  if (light.contrast < (shot.dark ? FLATTEST / 4 : FLATTEST))
    found.push("It is nearly one colour.");
  if (!shot.dark && (light.mean < DARKEST || light.black > MOST_BLACK)) found.push("It is dark.");
  if (light.mean > BRIGHTEST) found.push("It is too bright.");
  if (light.white > MOST_WHITE) found.push(`${percent(light.white)} of it is white, as in fog.`);
  return found;
}

export async function measureLight(file: string): Promise<Light> {
  // Enlarging or shrinking first would even out the contrast that small things make.
  const { data } = await sharp(file)
    .flatten()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = data.length / 3;
  let sum = 0;
  let squares = 0;
  let black = 0;
  let white = 0;
  for (let at = 0; at < data.length; at += 3) {
    const [red, green, blue] = [data[at]!, data[at + 1]!, data[at + 2]!];
    const value = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    sum += value;
    squares += value * value;
    if (value < 8) black++;
    const darkest = Math.min(red, green, blue);
    if (darkest > 180 && Math.max(red, green, blue) - darkest < 30) white++;
  }
  const mean = sum / pixels;
  return {
    mean,
    contrast: Math.sqrt(Math.max(0, squares / pixels - mean * mean)),
    black: black / pixels,
    white: white / pixels,
  };
}

export function percent(share: number): string {
  return `${Math.round(100 * share)} percent`;
}
