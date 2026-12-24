import type { Person, Position, Routine, TimeRange } from "../../../contract/generated/snapshot.ts";
import type { Day, DayPart } from "./document.ts";
import type { World } from "./world.ts";

const HOURS = 24;

/**
 * What someone does with the objects of a tag. The tags have no name in the game, so this list words them. The game
 * marks work as such, so a tag of work needs an entry only when it says more. Any other tag that isn't here stops
 * the publication, because nothing else tells what it means.
 */
const WITH: Readonly<Record<string, string>> = {
  aio_bed: "Sleeps",
  tag_leisure: "Rests",
  tag_job_blacksmith: "Works at the forge",
  tag_shopkeeper: "Keeps the shop",
  tag_guard: "Stands guard",
  tag_music: "Plays music",
  "tag_job-fisherman": "Fishes",
  tag_purchase: "Goes shopping",
  tag_idle: "Stands around",
};

const WITHOUT: Readonly<Record<string, string>> = {
  WanderPackage: "Walks around",
  WaypointPackage: "Walks the same round",
  HoldPositionPackage: "Stays in one spot",
  MonsterSleepPackage: "Sleeps",
};

/**
 * The day of someone as long as no quest changes it. The first routine whose hours cover the time decides, as in
 * `PackageStack.UpdatePackageSelection`. When nothing to use is free, someone does what the next routine says until
 * then, which is nearly always to walk around in the same place. Null for someone who only stands where they are.
 */
export function dayOf(
  world: World,
  { routines, position }: Person,
  /** The addresses of the places with a page. */
  shown: ReadonlySet<string>,
): Day | null {
  const own = routines.filter(canRun);
  const parts: DayPart[] = [];
  for (const { from, to } of marksOf(own)) {
    const routine = own.find(({ during }) => during === null || covers(during, from));
    if (routine === undefined) continue;
    const part = partOf(world, routine, position, shown);
    const last = parts.at(-1);
    if (last !== undefined && last.to === from && isSame(last, part))
      parts[parts.length - 1] = { ...last, to };
    else parts.push({ from, to, ...part });
  }
  // Someone whom only a quest brings into the world waits until then in a room that nobody can enter.
  if (parts.every(({ place }) => place === null)) return null;
  // What has a name can be switched on or off by a quest.
  return { parts, canChange: routines.some(({ name }) => name !== null) };
}

/** The parts of the day in which no routine begins or ends. */
export function marksOf(routines: readonly Routine[]): TimeRange[] {
  const hours = new Set([0, HOURS]);
  for (const { during } of routines) if (during !== null) hours.add(during.from).add(during.to);
  const marks = [...hours].sort((a, b) => a - b);
  return marks.slice(0, -1).map((from, at) => ({ from, to: marks[at + 1] ?? HOURS }));
}

/**
 * The game skips objects without an area, such as the bed of someone without a home. A routine with a name and
 * without hours belongs to a scene of a quest, which switches it off when that is over.
 */
export function canRun({ onAtStart, name, during, gameClass, place }: Routine): boolean {
  if (name !== null && during === null) return false;
  return onAtStart && (gameClass !== "ObjectInteractionPackage" || place?.shape != null);
}

/** `WorldTime.Between`. Hours that end when they begin never come. */
export function covers({ from, to }: NonNullable<Routine["during"]>, hour: number): boolean {
  if (from < to) return hour >= from && hour < to;
  return from > to && (hour >= from || hour < to);
}

function partOf(
  world: World,
  routine: Routine,
  start: Position,
  shown: ReadonlySet<string>,
): Omit<DayPart, "from" | "to"> {
  const at = routine.place?.shape?.position ?? routine.waypoints?.points[0] ?? start;
  const isShown = world.marksAt(at) !== null && shown.has(world.link(at).address);
  return {
    doing: doingOf(routine),
    place: isShown ? world.link(at) : null,
    spot: isShown ? world.spot(at) : null,
  };
}

function doingOf({ gameClass, uses, assetName, activity, place }: Routine): string {
  const named = gameClass === "ObjectInteractionPackage" ? WITH[uses[0] ?? ""] : WITHOUT[gameClass];
  const doing = named ?? (activity === "Working" ? "Works" : undefined);
  if (doing === undefined) throw new Error(`What does someone do with the routine ${assetName}?`);
  // The game gives most people a home of their own.
  return place?.anchor === "home" ? `${doing} at home` : doing;
}

const isSame = (a: Omit<DayPart, "from" | "to">, b: Omit<DayPart, "from" | "to">) =>
  a.doing === b.doing && a.place?.name === b.place?.name;
