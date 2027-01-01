import type {
  AreaShape,
  Person,
  Position,
  Routine,
  TimeRange,
  UsableObject,
} from "../../../contract/generated/snapshot.ts";
import type { Act, Day, DayPart, Household, Reach } from "./document.ts";
import { homeOf } from "./homes.ts";
import { listed, uncapitalized } from "./text.ts";
import type { World } from "./world.ts";

const HOURS = 24;
const MORNING = 6;
const EVENING = 18;

/**
 * What someone does with the objects of a tag, with its drawing. The tags have no name in the game, so this list words
 * them. The game marks work as such, so a tag of work needs an entry only when it says more. Any other tag that isn't
 * here stops the publication, because nothing else tells what it means.
 */
const WITH: Readonly<Record<string, readonly [Act, string]>> = {
  aio_bed: ["sleep", "Sleeps"],
  tag_leisure: ["rest", "Rests"],
  tag_job_blacksmith: ["work", "Works at the forge"],
  tag_shopkeeper: ["shop", "Keeps the shop"],
  tag_guard: ["guard", "Stands guard"],
  tag_music: ["music", "Plays music"],
  "tag_job-fisherman": ["fish", "Fishes"],
  tag_purchase: ["stand", "Goes shopping"],
  tag_idle: ["stand", "Stands around"],
};

const BEGS = "Begs";
/**
 * What an object shows someone doing, by its name in the files of the game. The authors' names are all that says it, so
 * a name that isn't here leaves the words of the tag, which are true of it as well. Someone with several objects to
 * choose from does these in this order.
 */
const AT: Readonly<Record<string, readonly [Act, string]>> = {
  "play-drum": ["music", "Plays the drum"],
  "play-erhu": ["music", "Plays the erhu"],
  stand_guard: ["guard", "Stands guard"],
  "melee-combat": ["work", "Trains with a weapon"],
  "ranged-combat": ["work", "Trains with a weapon"],
  "fish-sit": ["fish", "Fishes"],
  "fish-stand": ["fish", "Fishes"],
  "blacksmith-hammer": ["work", "Works at the forge"],
  "blacksmith-feed-fire": ["work", "Tends the fire"],
  "woodsmith-saw": ["work", "Saws wood"],
  "woodsmith-hammer-forward": ["work", "Hammers"],
  "woodsmith-hammer-down": ["work", "Hammers"],
  "chop-wood": ["work", "Chops wood"],
  "work-field": ["work", "Works in the field"],
  "mortar-and-pestle": ["work", "Grinds ingredients"],
  "stir-soup": ["work", "Cooks"],
  dig: ["work", "Digs"],
  shovel: ["work", "Shovels"],
  "shrine-clean": ["work", "Cleans the shrine"],
  "shrine-clean_short": ["work", "Cleans the shrine"],
  sweep: ["work", "Sweeps"],
  examine: ["work", "Examines things"],
  "examine-table": ["work", "Examines things"],
  "examine-shuffle": ["work", "Examines things"],
  "stand_shrine-dance": ["rest", "Dances for the spirits"],
  stand_meditate: ["rest", "Meditates"],
  "shrine-pray_kneel": ["rest", "Prays"],
  "beg-sit": ["rest", BEGS],
  beg_kneel: ["rest", BEGS],
  eat_kneel: ["rest", "Eats"],
  "sit-floor-table-eat": ["rest", "Eats"],
  "sit-kneel": ["rest", "Sits on the ground"],
  "pre_eng_chair-core": ["rest", "Sits on a chair"],
  "lean-counter": ["rest", "Leans on a counter"],
  "lean-against-wall": ["rest", "Leans against a wall"],
  "lean-against-wall-smoke": ["rest", "Leans against a wall and smokes"],
  "warm-fire": ["fire", "Warms up at a fire"],
};
const ORDER = Object.keys(AT);
/** Whoever does more different things than this only works or rests. */
const MOST = 4;
/** What the routine itself says better than the object, such as whom a shop belongs to. */
const KEPT: ReadonlySet<string> = new Set(["tag_shopkeeper", "tag_purchase"]);

/** What someone finds in the area of a routine to do it with. */
function seatsOf({ gameClass, uses, place }: Routine, objects: readonly UsableObject[]) {
  const area = place?.shape;
  if (gameClass !== "ObjectInteractionPackage" || !area) return [];
  return objects.filter(
    (each) =>
      each.presentAtStart &&
      each.uses.some((tag) => uses.includes(tag)) &&
      isIn(area, each.position),
  );
}

/**
 * What lies in the middle of an area where people meet. The export knows only the area, so this names what stands
 * there in the game. Both games have it in the same spot.
 */
const MEETING: readonly { readonly x: number; readonly z: number; readonly where: string }[] = [
  // Hiamo was seen there from 18:00 on, about 3 m from the middle.
  { x: -182.3, z: -1108.5, where: "at the campfire on the beach" },
];

const isAt = ({ x, z }: (typeof MEETING)[number], { place }: Routine): boolean => {
  const middle = place?.shape?.position;
  return middle !== undefined && Math.hypot(middle.x - x, middle.z - z) < 1;
};

/** What is said here of a spot at which this export has no area of a routine any more. */
export function staleMeetings(people: readonly Person[]): string[] {
  const routines = people.flatMap((person) => person.routines);
  return MEETING.filter((spot) => !routines.some((routine) => isAt(spot, routine))).map(
    ({ x, z, where }) =>
      `days.ts: nobody has a routine at ${x}, ${z} any more, where people are said to meet "${where}"`,
  );
}

const WITHOUT: Readonly<Record<string, readonly [Act, string]>> = {
  WanderPackage: ["walk", "Walks around"],
  WaypointPackage: ["stand", "Stands in one spot"],
  HoldPositionPackage: ["stand", "Stays in one spot"],
  MonsterSleepPackage: ["sleep", "Sleeps"],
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
  objects: readonly UsableObject[],
): Day | null {
  const own = routines.filter(canRun);
  const parts: DayPart[] = [];
  for (const { from, to } of marksOf(own)) {
    const routine = own.find(({ during }) => during === null || covers(during, from));
    if (routine === undefined) continue;
    const part = partOf(world, routine, position, shown, objects);
    const last = parts.at(-1);
    if (last !== undefined && last.to === from && isSame(last, part))
      parts[parts.length - 1] = { ...last, to };
    else parts.push({ from, to, ...part });
  }
  // Someone whom only a quest brings into the world waits until then in a room that nobody can enter.
  if (parts.every(({ place }) => place === null)) return null;
  return { parts };
}

/**
 * Where someone is by day, which is where a player looks for them. The game creates people somewhere else and lets
 * their routines take them there. Work counts first, because that is when they trade, and then the morning. Null for
 * someone without a routine that names a place by day, and for someone whom a quest keeps where they are.
 */
export function byDay(
  routines: readonly Routine[],
  /** Whether they can walk into the area of a routine. Whoever can't stays where they start. */
  isReached: (area: AreaShape) => boolean,
): Position | null {
  if (routines.some(({ onAtStart, name, during }) => onAtStart && name !== null && during === null))
    return null;
  const own = routines.filter(canRun);
  const parts = marksOf(own)
    .filter(({ from, to }) => to > MORNING && from < EVENING)
    .flatMap(({ from }) => own.find(({ during }) => during === null || covers(during, from)) ?? []);
  const part = parts.find(({ activity }) => activity === "Working") ?? parts[0];
  const area = part?.place?.shape;
  return part === undefined || (area && !isReached(area)) ? null : placeOf(part);
}

/** The middle of the area of a routine, or the first of its waypoints. */
const placeOf = ({ place, waypoints }: Routine): Position | null =>
  place?.shape?.position ?? waypoints?.points[0] ?? null;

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
  objects: readonly UsableObject[],
): Omit<DayPart, "from" | "to"> {
  const area = routine.place?.shape;
  // `ObjectInteractionPackage.GoToRandomPointInLocation` lets someone stand still whom no way leads into the area.
  if (area && world.canWalkTo(start, area) === false) {
    const isShown = isOnGround(world, start, 0) && shown.has(world.link(start).address);
    const [act, doing] = WITH.tag_idle!;
    return {
      act,
      doing,
      isAtHome: false,
      place: isShown ? world.link(start) : null,
      spot: isShown ? world.ground(start) : null,
      ground: null,
      round: [],
    };
  }
  const at = placeOf(routine) ?? start;
  const seats = seatsOf(routine, objects);
  // Of several, someone takes any that is free.
  const seat = seats.length === 1 ? seats[0]!.position : null;
  const radius = routine.place?.shape?.radius ?? 0;
  const isShown = isOnGround(world, at, radius) && shown.has(world.link(at).address);
  const points = routine.waypoints?.points ?? [];
  return {
    ...doingOf(routine, seats),
    place: isShown ? world.link(at) : null,
    spot: isShown ? world.ground(seat ?? at) : null,
    // The outline of a home says more than the bed in it.
    ground:
      isShown && routine.place?.shape && (seat === null || routine.place.anchor === "home")
        ? groundOf(routine.place.shape)
        : null,
    round: isShown && points.length > 1 ? points.map((point) => world.ground(point)) : [],
  };
}

/** The area of a routine from above. Null for a single spot. */
function groundOf({ position, radius, width, depth }: AreaShape): Reach | null {
  const [x, z] = [metres(position.x), metres(position.z)];
  if (radius !== null) return radius > 0 ? { x, z, radius: metres(radius), corners: [] } : null;
  if (width === null || depth === null) return null;
  const corner = (across: number, along: number) => ({
    x: metres(position.x + (across * width.x + along * depth.x) / 2),
    z: metres(position.z + (across * width.z + along * depth.z) / 2),
  });
  return {
    x,
    z,
    radius: null,
    corners: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
  };
}
const metres = (value: number) => Math.round(value * 10) / 10;

/** Whether a point lies in an area, seen from above. */
function isIn({ position, radius, width, depth }: AreaShape, at: Position): boolean {
  if (at.map.id !== position.map.id) return false;
  const [x, z] = [at.x - position.x, at.z - position.z];
  if (radius !== null) return Math.hypot(x, z) <= radius;
  return [width, depth].every(
    (edge) => edge !== null && Math.abs(x * edge.x + z * edge.z) <= (edge.x ** 2 + edge.z ** 2) / 2,
  );
}

/** The home of someone: who else sleeps there, and the hours in which none of them has a routine in it. */
export function householdOf(
  world: World,
  person: Person,
  people: readonly Person[],
  nameOf: (person: Person) => Household["others"][number],
): Household | null {
  const home = homeOf(person);
  if (home === null || !isOnGround(world, home.position, 0)) return null;
  const together = people.filter((other) => {
    const own = homeOf(other);
    return own !== null && isIn(own, home.position) && isIn(home, own.position);
  });
  const empty: { from: number; to: number }[] = [];
  for (const { from, to } of marksOf(together.flatMap(({ routines }) => routines.filter(canRun)))) {
    const isEmpty = together.every(({ routines, position }) => {
      const routine = routines.filter(canRun).find(({ during }) => during === null || covers(during, from)); // prettier-ignore
      return !isIn(home, (routine && placeOf(routine)) ?? position);
    });
    const last = empty.at(-1);
    if (!isEmpty) continue;
    if (last?.to === from) last.to = to;
    else empty.push({ from, to });
  }
  return {
    ground: groundOf(home)!,
    others: together.filter((other) => other !== person).map(nameOf),
    empty,
  };
}

/**
 * Whether a player gets to where someone is. What people sit around can fill the middle of an area, and that lies up
 * to a few metres above or below the ground, so any ground of it will do.
 */
function isOnGround(world: World, at: Position, radius: number): boolean {
  if (world.isReached(at)) return true;
  const aside = [-radius / 2, 0, radius / 2];
  const up = [0, 1, 2, 3].filter((height) => height < radius);
  return aside.some((x) =>
    aside.some((z) =>
      up.some((y) => world.isReached({ ...at, x: at.x + x, y: at.y + y, z: at.z + z })),
    ),
  );
}

function doingOf(
  routine: Routine,
  seats: readonly UsableObject[],
): Pick<DayPart, "act" | "doing" | "isAtHome"> {
  const { gameClass, uses, assetName, activity, place, waypoints } = routine;
  // The game gives most people a home of their own.
  const isAtHome = place?.anchor === "home";
  if (gameClass === "WaypointPackage" && (waypoints?.points.length ?? 0) > 1)
    return { act: "walk", doing: "Walks a fixed route", isAtHome };
  const named = gameClass === "ObjectInteractionPackage" ? WITH[uses[0] ?? ""] : WITHOUT[gameClass];
  const known = named ?? (activity === "Working" ? (["work", "Works"] as const) : undefined);
  if (known === undefined) throw new Error(`What does someone do with the routine ${assetName}?`);
  const [act, doing] = (KEPT.has(uses[0] ?? "") ? undefined : seenAt(seats)) ?? known;
  // The home of a beggar is the corner where they beg.
  if (isAtHome) return { act, doing: doing === BEGS ? doing : `${doing} at home`, isAtHome };
  const meeting = MEETING.find((spot) => isAt(spot, routine));
  if (meeting === undefined) return { act, doing, isAtHome };
  // The campfire is the fire at which they warm up.
  const there = `${doing.replace(/ at a fire$/, "")} ${meeting.where}`;
  return { act: act === "rest" ? "fire" : act, doing: there, isAtHome };
}

/** What the objects in an area show, of which someone takes any. Undefined when nobody knows what one of them means. */
function seenAt(seats: readonly UsableObject[]): readonly [Act, string] | undefined {
  // Several objects of one kind have a number at the end.
  const names = new Set(
    seats.map(({ objectName }) => objectName.replace(/^pre_aiobject_utility_|_\d+$/g, "")),
  );
  // Whoever smokes at one wall and not at another leans against one.
  if (names.has("lean-against-wall")) names.delete("lean-against-wall-smoke");
  const sorted = [...names].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const words = new Map<string, Act>();
  for (const name of sorted) {
    const own = AT[name];
    if (own === undefined) return undefined;
    words.set(own[1], own[0]);
  }
  const [first, ...others] = [...words.keys()];
  if (first === undefined || words.size > MOST) return undefined;
  return [words.get(first)!, listed([first, ...others.map(uncapitalized)], "or")];
}

const isSame = (a: Omit<DayPart, "from" | "to">, b: Omit<DayPart, "from" | "to">) =>
  a.doing === b.doing && a.place?.name === b.place?.name;
