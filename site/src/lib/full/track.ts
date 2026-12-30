// The colored lines beside a walkthrough: one for each ending, from the first step to the last one that needs it.
import type { Dot, Numbered, Path } from "#lib/map/spots.ts";
import type { WayPart } from "./questguides.server.ts";

/** One line within one row. */
interface Lane {
  /** The id of the ending, or null in a quest without any. */
  ending: string | null;
  /** Whether it comes in from the row above. */
  above: boolean;
  /** Whether it goes on to the row below. */
  below: boolean;
  /** How many lines turn off above it to a branch of this row. Null when this one doesn't. */
  turn: number | null;
}
interface TrackRow {
  kind: "step" | "branch" | "join";
  part: WayPart | null;
  /** The number of a step within its list. */
  number: string | null;
  endings: readonly string[];
  lanes: Lane[];
  /** The first and the last line that a step belongs to. */
  span: readonly [number, number];
  /** Whether to say which endings need the step, because the lines alone don't show it. */
  isNamed: boolean;
}

const isSame = (own: readonly string[], other: readonly string[] | undefined) =>
  own.length === other?.length && own.every((each, index) => each === other[index]);

/** Branches that hold nothing but their name and their endings, which are a small table within the step. */
export const isTable = ({ below, parts }: WayPart): boolean =>
  below === "decision" && parts.every((part) => part.texts.length + part.parts.length === 0);
/**
 * Whether a reader can see what there is to choose in a step without hearing how the quest ends. A table has nothing
 * but the endings, and a branch that is named after its ending tells it.
 */
export const isOpenable = (step: WayPart, endings: readonly { name: string }[]): boolean =>
  step.below === "decision" &&
  !isTable(step) &&
  !step.parts.some((part) => endings.some(({ name }) => name === part.name));
/** A step without a word of the endings. Its choices are there once a reader opens them. */
export function untold(
  step: WayPart,
  endings: readonly { name: string }[],
  isOpen: boolean,
): WayPart {
  if (step.below === "decision" && !(isOpen && isOpenable(step, endings)))
    return { ...step, endings: [], below: "points", parts: [], label: null };
  // What is folded below a choice says what comes of it.
  const parts = step.parts.map((part) => ({ ...untold(part, endings, isOpen), folds: [] }));
  return { ...step, endings: [], parts };
}
/** Whether an address leads to this part or to one within it. */
export const holds = ({ id, label, parts, folds }: WayPart, address: string): boolean =>
  id === address ||
  (label !== null && idOfLabel(label) === address) ||
  [...parts, ...folds].some((part) => holds(part, address));
const branchesOf = (part: WayPart) =>
  part.below === "decision" && !isTable(part) ? part.parts : [];

/**
 * The rows of a list of steps, or of the branches of a decision within a branch. Every row holds every line, in the
 * same order: those that end first lie on the right, next to the branches, so that few lines cross.
 */
export function rowsOf(
  parts: readonly WayPart[],
  endings: readonly string[],
  isDecision: boolean,
): TrackRow[] {
  const rows: Omit<TrackRow, "lanes" | "span" | "isNamed">[] = [];
  let number = "";
  const row = (kind: TrackRow["kind"], part: WayPart | null, own: readonly string[]) =>
    rows.push({ kind, part, number: kind === "step" ? number : null, endings: own });
  if (isDecision) for (const part of parts) row("branch", part, part.endings);
  else
    for (const [index, part] of parts.entries()) {
      number = `${index + 1}`;
      row("step", part, part.endings);
      const branches = branchesOf(part);
      for (const branch of branches) row("branch", branch, branch.endings);
      const next = parts[index + 1]?.endings ?? [];
      const joining = branches.filter((branch) =>
        branch.endings.some((each) => next.includes(each)),
      );
      if (joining.length > 1 && next.length > 1) row("join", null, next);
    }

  const lastOf = (ending: string) => rows.findLastIndex((one) => one.kind !== "join" && one.endings.includes(ending)); // prettier-ignore
  const order: (string | null)[] =
    endings.length === 0 ? [null] : endings.toSorted((a, b) => lastOf(b) - lastOf(a));
  return rows.map((one, at) => {
    const own = order.flatMap((ending, index) =>
      ending === null || one.endings.includes(ending) ? [index] : [],
    );
    const last = (ending: string | null) => (ending === null ? rows.length - 1 : lastOf(ending));
    const missing = endings.filter((ending) => !one.endings.includes(ending));
    return {
      ...one,
      lanes: order.map((ending, index) => ({
        ending,
        above: (at > 0 || isDecision) && at <= last(ending),
        below: at < last(ending),
        // The line next to the branch turns first.
        turn: one.kind === "branch" && own.includes(index) ? own.length - 1 - own.indexOf(index) : null, // prettier-ignore
      })),
      span: [own[0] ?? 0, own.at(-1) ?? 0],
      // A line that ended at its branch needs no more words, and the step before has said the same already.
      isNamed: one.kind === "step" && !isSame(one.endings, rows.findLast(({ kind }, index) => index < at && kind === "step")?.endings) && missing.some((ending) => lastOf(ending) > at || rows[lastOf(ending)]?.kind === "step"), // prettier-ignore
    };
  });
}

/** Such as `You choose your ending in step 5.` Where a choice only locks some out, the steps before it are named instead. */
export function whenOf(steps: readonly WayPart[]): string[] {
  const deciding = steps.flatMap((step, index) => (step.below === "decision" ? [index + 1] : []));
  const [first] = deciding;
  if (first === undefined) return [];
  const tables = steps.flatMap((step, index) => (isTable(step) ? [index + 1] : []));
  const choosing = deciding.filter((number) => !tables.includes(number));
  const name = (numbers: readonly number[]) =>
    numbers.length === 1
      ? `step ${numbers[0]}`
      : `steps ${numbers.slice(0, -1).join(", ")} and ${numbers.at(-1)}`;
  return [
    ...(tables.length > 0 && first === 2 ? ["Step 1 is the same for every ending."] : []),
    ...(tables.length > 0 && first === 3 ? ["Steps 1 and 2 are the same for every ending."] : []),
    ...(tables.length > 0 && first > 3
      ? [`Steps 1 to ${first - 1} are the same for every ending.`]
      : []),
    ...(tables.length > 0 ? [`Which endings you can choose depends on ${name(tables)}.`] : []),
    ...(choosing.length > 0 ? [`You choose your ending in ${name(choosing)}.`] : []),
  ];
}

/** The custom property with the color of an ending. */
export const toneOf = (all: readonly string[], ending: string): string =>
  `--ending-${all.indexOf(ending) + 1}`;

/** The id of what the walkthrough says about a pin, such as `step-3` or `spot-3a`. */
export const idOfLabel = (label: string): string =>
  /^\d+$/.test(label) ? `step-${label}` : `spot-${label}`;

/** Where a pin or a dot lies. In an interior, its height says on which floor. */
type At<T> = T & { height?: number; inside?: string | undefined };

/** What the map shows of the steps, or only of those that lead to the chosen ending. */
export function marksOf(
  steps: readonly WayPart[],
  all: readonly string[],
  ending: string | undefined,
): { pins: At<Numbered>[]; dots: At<Dot>[]; ways: Path[] } {
  const pins: At<Numbered>[] = [];
  const dots: At<Dot>[] = [];
  const ways: Path[] = [];
  /** `tag` holds the label of the closest part around it until a spot has got it. The others are dots. */
  const walk = (part: WayPart, name: string, tag: { label: string | null }): void => {
    if (ending !== undefined && part.endings.length > 0 && !part.endings.includes(ending)) return;
    const [own, ...others] = part.endings;
    const tone = own !== undefined && others.length === 0 ? toneOf(all, own) : undefined;
    for (const { x, y, z, inside } of part.spots) {
      const at = { x, y: z, height: y, inside, tone };
      dots.push(at);
      if (tag.label !== null) pins.push({ label: tag.label, name: part.name || name, ...at });
      tag.label = null;
    }
    if (part.path.length > 0 && (tone || all.length === 0))
      ways.push({ points: part.path, tone: tone ?? "--tone-step" });
    for (const one of part.parts)
      walk(one, part.name || name, one.label === null ? tag : { label: one.label });
  };
  for (const [index, step] of steps.entries()) {
    // A step whose ways have letters needs no pin of its own, unless it is somewhere itself.
    const isLettered = step.parts.some(({ label }) => label !== null);
    walk(step, step.name, {
      label: isLettered && step.spots.length === 0 ? null : `${index + 1}`,
    });
  }
  return { pins, dots, ways };
}
