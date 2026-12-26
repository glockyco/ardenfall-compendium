import type { Glow, Lift, Measured } from "./matte";

/** Something to draw alone, by its kind and id in the snapshot. */
export interface Subject {
  /**
   * `character` is a kind of character and `person` someone placed in the world.
   * `race` is someone whom a player could make in the character creation.
   */
  kind: "character" | "person" | "item" | "race";
  id: string;
  name: string;
  level: number;
  /** Only head and chest, as for people. */
  bust: boolean;
  /** Whether it can be read, such as a book or a letter. */
  book: boolean;
  /** The pages that can show the picture, as `kind/address`. For a `race` somebody chooses the picture. */
  pages: readonly string[];
}

/** What the game says about a model it has drawn. `mod/src/Photos/ModelRequest.cs` explains the values. */
export interface Rendered {
  model: string;
  asset: string;
  /** Which of the views of the setup shows it. */
  view: keyof Setup["views"];
  clip: string | null;
  worn: readonly string[];
  /** How far the eyes miss their focus and how far they look apart, in degrees. Null without moving eyes. */
  eyes: { off: number; apart: number } | null;
  milliseconds: number;
}

/** The angles and the light, the same for all of one run. */
export interface Setup {
  size: number;
  /** The longer side of the finished picture. */
  finished: number;
  light: { key: number; fill: number; rim: number; ambient: number };
  /** Where people look, in degrees beside the camera. */
  gaze: { right: number; up: number };
  /** Brightens the dark colours of the finished picture, see `matte.ts`. */
  lift: Lift;
  /** Instead of the lift, for people, see `matte.ts`. */
  glow: Glow;
  /** What the game models with its point or its neck down. */
  turns: readonly Turn[];
  views: Record<
    "whole" | "low" | "bust" | "worn" | "hand" | "upright" | "lying" | "flat",
    { angle: number; above: number }
  >;
}

/** Turns the picture of a model clockwise. The same mesh can stand right in another view. */
export interface Turn {
  /** How the name of its mesh begins. */
  mesh: string;
  view: keyof Setup["views"];
  degrees: number;
}

export const SETUP: Setup = {
  size: 2048,
  finished: 1024,
  light: { key: 1.6, fill: 0.5, rim: 0.4, ambient: 0.9 },
  gaze: { right: 0, up: 0 },
  lift: { usual: 0.65, most: 0.4 },
  glow: { gain: 1.35, saturation: 1.3 },
  turns: [
    // A knife leans to the right with the blade up, and an arrow stands straight up.
    { mesh: "msh_decor_gan-decor_knife.", view: "flat", degrees: 225 },
    { mesh: "msh_item_projectile_arrow/", view: "flat", degrees: 203 },
    { mesh: "msh_item_weap_shell_arrow/", view: "flat", degrees: 203 },
    // The other bottles stand upright in the hand.
    { mesh: "msh_item_potion_stamina_", view: "hand", degrees: 205 },
  ],
  views: {
    whole: { angle: 30, above: 12 },
    low: { angle: 35, above: 32 },
    bust: { angle: 18, above: 2 },
    worn: { angle: 30, above: 8 },
    hand: { angle: 0, above: 0 },
    upright: { angle: 25, above: 8 },
    lying: { angle: 30, above: 28 },
    flat: { angle: 20, above: 55 },
  },
};

/** The setup with the camera of every view at another angle, for the few models whose usual side hides them. */
export const seenFrom = (setup: Setup, side: Partial<Setup["views"]["whole"]>): Setup => ({
  ...setup,
  views: Object.fromEntries(
    Object.entries(setup.views).map(([view, own]) => [view, { ...own, ...side }]),
  ) as Setup["views"],
});

const DARKEST = 6;
const BRIGHTEST = 240;
/** The spread of the light as a share of it. */
const FLATTEST = 0.04;
/** An outline below it is lost on the page. */
const FAINTEST = 1.3;
/** In degrees. Eyes that look at a camera close by turn about 3 degrees towards each other. */
const CROOKED = 8;

/** The file of a subject below the folder of a run. The ids of the snapshot are safe as names. */
export function fileOf({ kind, id }: Pick<Subject, "kind" | "id">): string {
  if (!/^[A-Za-z0-9_.-]+$/.test(id) || id.startsWith("."))
    throw new Error(`The id "${id}" can't be the name of a file.`);
  return `${kind}/${id}.png`;
}

export const turnOf = (
  { turns }: Pick<Setup, "turns">,
  { model, view }: Pick<Rendered, "model" | "view">,
): number => turns.find((each) => each.view === view && model.startsWith(each.mesh))?.degrees ?? 0;

/** Everything that speaks against the picture of a model. */
export function modelProblems(
  { kind, bust }: Pick<Subject, "kind" | "bust">,
  { clip, view, eyes }: Pick<Rendered, "clip" | "view" | "eyes">,
  { fills, touches, apart, light, outline, missing }: Measured,
): string[] {
  if (fills === 0) return ["It is empty."];
  const found: string[] = [];
  // Of a bust the lower part runs out of the picture.
  if (touches.top || touches.upperSides || (!bust && (touches.bottom || touches.lowerSides)))
    found.push("It is cut off.");
  if (bust && !touches.bottom) found.push("The chest ends inside the picture.");
  // The finished picture has its empty space cut off, so this is only about what is too small to be sharp.
  if (fills < 0.25) found.push(`Its longer side takes only ${percent(fills)} of the picture.`);
  // A pair of shoes and a group of mushrooms are items, but nobody consists of loose parts.
  if (kind !== "item" && apart > 0.2)
    found.push(`${percent(apart)} of what is drawn hangs apart from the rest.`);
  if (kind !== "item" && clip === null) found.push("It stands in the pose it was modelled in.");
  if (eyes !== null && eyes.apart > CROOKED)
    found.push(`The eyes look ${Math.round(eyes.apart)} degrees apart.`);
  // The head of a whole body can be turned so far away that the eyes don't reach the camera.
  if (eyes !== null && bust && eyes.off > CROOKED)
    found.push(`The eyes look ${Math.round(eyes.off)} degrees past their focus.`);
  if (missing > 0.1) found.push("The game has no material for it.");
  if (light.mean < DARKEST) found.push("It is dark.");
  if (light.mean > BRIGHTEST || light.white > 0.85) found.push("It is nearly white.");
  // A sheet of paper has one colour.
  if (view !== "flat" && light.contrast < FLATTEST * light.mean)
    found.push("It is nearly one colour.");
  // A person stands before a sun.
  if (!bust && outline < FAINTEST)
    found.push(
      `Its outline hardly stands out from the page. The contrast is ${outline.toFixed(2)}.`,
    );
  return found;
}

function percent(share: number): string {
  return `${Math.round(100 * share)} percent`;
}
