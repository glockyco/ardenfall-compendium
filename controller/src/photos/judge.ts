import sharp from "sharp";
import type { Shot } from "./shot-list";

/** What the game says about a picture. `mod/src/Photos/PhotoShot.cs` explains the values. */
export interface Taken {
  position: readonly number[];
  look: readonly number[];
  inFrame: number;
  visible: number;
  hiddenBy: string | null;
  /** Null unless the shot asks for the head. */
  headShown: boolean | null;
  /** The share of the picture that other people take. */
  others: number;
  clearance: number | null;
  insideSomething: boolean;
  /** Of the angles to choose from. */
  angle: number | null;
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
  milliseconds: number;
}

/** The brightness of a picture, from 0 to 255. */
export interface Light {
  mean: number;
  /** The standard deviation. A picture of one colour has none. */
  contrast: number;
  /** The share of nearly black pixels. */
  black: number;
}

const DARKEST = 32;
const BRIGHTEST = 220;
const FLATTEST = 12;
const MOST_BLACK = 0.6;
/** Closer than this, a leaf or a wall fills the picture. */
const NEAREST = 0.8;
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
  if (shot.subject.head) {
    if (taken.headShown !== true)
      found.push("The head isn't in the picture, or something hides it.");
    if (taken.others > MOST_OTHERS) found.push(`Other people take ${percent(taken.others)} of it.`);
  }
  if (taken.insideSomething) found.push("The camera stands inside something.");
  else if (taken.clearance !== null && taken.clearance < NEAREST)
    found.push(`Something is ${taken.clearance.toFixed(2)} m in front of the camera.`);
  if (taken.weather !== shot.weather) found.push(`The weather is ${taken.weather ?? "unknown"}.`);
  if (light.contrast < (shot.dark ? FLATTEST / 4 : FLATTEST))
    found.push("It is nearly one colour.");
  if (!shot.dark && (light.mean < DARKEST || light.black > MOST_BLACK)) found.push("It is dark.");
  if (light.mean > BRIGHTEST) found.push("It is too bright.");
  return found;
}

export async function measureLight(file: string): Promise<Light> {
  // Enlarging or shrinking first would even out the contrast that small things make.
  const { data } = await sharp(file)
    .flatten()
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let sum = 0;
  let squares = 0;
  let black = 0;
  for (const value of data) {
    sum += value;
    squares += value * value;
    if (value < 8) black++;
  }
  const mean = sum / data.length;
  return {
    mean,
    contrast: Math.sqrt(Math.max(0, squares / data.length - mean * mean)),
    black: black / data.length,
  };
}

function percent(share: number): string {
  return `${Math.round(100 * share)} percent`;
}
