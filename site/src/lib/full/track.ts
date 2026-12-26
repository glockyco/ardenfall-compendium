// The colored lines beside a walkthrough: one for each ending, from the first step to the last one that needs it.
import type { Dot, Numbered, Path } from "#lib/map/spots.ts";
import type { WayPart } from "./questguides.server.ts";

/** One line within one row. */
export interface Lane {
  /** The id of the ending, or null in a quest without any. */
  ending: string | null;
  /** Whether it comes in from the row above. */
  above: boolean;
  /** Whether it goes on to the row below. */
  below: boolean;
  /** How many lines turn off above it to a branch of this row. Null when this one doesn't. */
  turn: number | null;
}
export interface TrackRow {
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

/** Such as `The endings split at step 5. Steps 1 to 4 are the same for every ending.` */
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
    ...(first === 2 ? ["Step 1 is the same for every ending."] : []),
    ...(first === 3 ? ["Steps 1 and 2 are the same for every ending."] : []),
    ...(first > 3 ? [`Steps 1 to ${first - 1} are the same for every ending.`] : []),
    ...(tables.length > 0
      ? [
          tables.length === 1
            ? `Your choice in ${name(tables)} rules out some endings.`
            : `Your choices in ${name(tables)} rule out some endings.`,
        ]
      : []),
    ...(choosing.length > 0 ? [`The endings split at ${name(choosing)}.`] : []),
  ];
}

/** The custom property with the color of an ending. */
export const toneOf = (all: readonly string[], ending: string): string =>
  `--ending-${all.indexOf(ending) + 1}`;

/** Where a pin or a dot lies. In an interior, its height says on which floor. */
type At<T> = T & { height?: number; inside?: string | undefined };

/** Steps at one spot share a pin. So near each other they would push themselves away from where they are. */
const NEAR = 2;
function joined(pins: readonly At<Numbered>[]): At<Numbered>[] {
  const all: At<Numbered>[] = [];
  for (const pin of pins) {
    const same = all.find(
      ({ x, y, inside }) => inside === pin.inside && Math.hypot(x - pin.x, y - pin.y) < NEAR,
    );
    if (!same) all.push({ ...pin });
    else {
      same.label += `, ${pin.label}`;
      if (same.tone !== pin.tone) same.tone = undefined;
    }
  }
  return all;
}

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
    if (part.path.length > 0 && tone) ways.push({ points: part.path, tone });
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
  return { pins: joined(pins), dots, ways };
}
