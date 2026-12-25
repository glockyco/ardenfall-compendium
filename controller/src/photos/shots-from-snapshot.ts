import type { Audience } from "../../../pipeline/src/reach/reach";
import type { PlaceDocument, Spot } from "../../../pipeline/src/publish/document";
import type { BuildIdentity } from "../../../pipeline/src/snapshot/identity";
import { isRecord } from "../values";
import { siteOf } from "./from-snapshot";
import { gameOf } from "./run";
import { parseShotList } from "./shot-list";

/** The shared values of a list, see `shot-list.ts`. */
export interface Look {
  defaults: Record<string, unknown>;
  scoutDefaults: Record<string, unknown>;
}

const MAPS = { world: "overworld", interior: "interior" } as const;
/** The hours to try for someone who sleeps at the usual one. */
const HOURS = [12, 14, 9, 16, 8];
const ALL_AROUND = [0, 45, 90, 135, 180, 225, 270, 315];

/**
 * A list for the game that shows every place, creature and person with a page. Places come as scouts, because
 * only eyes can tell the best of several sides.
 */
export async function shotsOf(
  snapshot: string,
  plays: string,
  audience: Audience,
  { defaults, scoutDefaults }: Look,
): Promise<{ build: BuildIdentity; list: unknown }> {
  const { build, site } = await siteOf(snapshot, plays, audience);
  const { world, cast } = site.items.context;
  const hour = Number(defaults.hour);
  const scouts = site.places.documents.flatMap((place) => {
    const inside = place.ways.find(({ here }) => here.map === "interior")?.here;
    const spot = place.centre === null ? inside : middleOf(place, place.centre);
    if (spot === undefined || place.type === "Region") return [];
    const outside = spot.map === "world";
    return [
      {
        name: `place-${place.address}`,
        map: MAPS[spot.map],
        fov: outside ? 60 : 75,
        subject: { point: pointOf(spot), radius: outside ? 12 : 3 },
        angles: ALL_AROUND,
        distances: outside ? (place.type === "Settlement" ? [60, 110] : [22, 45]) : [6, 12],
        heights: [outside ? 10 : 2.5],
        aboveGround: outside ? 3 : undefined,
        turns: [0],
        tilt: outside ? 5 : 0,
      },
    ];
  });

  const days = new Map(site.cast.people.map((person) => [person.address, person.day]));
  const shots = cast.pages.flatMap(({ link, appearances }) => {
    const { kind, address } = link;
    if (address === null) return [];
    // One who is there for sure and from the start is worth more than one of a group that may come.
    const [first] = appearances.toSorted(
      (a, b) =>
        a.conditions.length - b.conditions.length || b.chance - a.chance || b.count - a.count,
    );
    if (first === undefined) return [];
    const parts = kind === "person" ? (days.get(address)?.parts ?? []) : [];
    const awake = [hour, ...HOURS].flatMap((at) => {
      const part = parts.find(({ from, to }) => from <= at && at < to);
      return part === undefined || part.doing.startsWith("Sleeps") ? [] : [{ at, spot: part.spot }];
    })[0];
    const spot = awake?.spot ?? world.spot(first.position);
    const { origin } = first.figure;
    // Somebody whom only a quest or a day of luck brings isn't in a new game.
    if (origin.kind === "encounter" || first.conditions.some((one) => one.kind === "later"))
      return [];
    return [
      {
        name: `${kind}-${address}`,
        map: MAPS[spot.map],
        fov: 45,
        ...(awake === undefined || awake.at === hour ? {} : { hour: awake.at }),
        // People walk between the seats and tools of their area, and creatures wander.
        subject: {
          character: first.name.trim(),
          ...(origin.kind === "person" ? { id: origin.id } : {}),
          point: pointOf(spot),
          radius: awake === undefined ? 60 : 25,
        },
        around: {
          angles: [0, 25, -25, 50, -50, 75, -75],
          fills: 0.5,
          heights: [0.3, 1.2, 2.2],
          ...(spot.map === "world" ? { aboveGround: 0.6 } : {}),
          turn: 0,
          tilt: 0,
        },
      },
    ];
  });

  // What the game draws after the caves is too bright, so they come last.
  const isInside = ({ map }: { map: string }) => Number(map === MAPS.interior);
  const list = {
    game: gameOf(build),
    defaults,
    scoutDefaults,
    shots: shots.toSorted((a, b) => isInside(a) - isInside(b)),
    scouts: scouts.toSorted((a, b) => isInside(a) - isInside(b)),
  };
  parseShotList(JSON.parse(JSON.stringify(list)));
  return { build, list };
}

/** The mark on the map floats above its place, so the middle of what stands around it counts. */
function middleOf(place: PlaceDocument, centre: Spot): Spot {
  const around = spotsIn(place).filter(
    ({ map, x, z }) => map === centre.map && Math.hypot(x - centre.x, z - centre.z) < 40,
  );
  const middle = (axis: "x" | "y" | "z") =>
    around.map((spot) => spot[axis]).toSorted((a, b) => a - b)[around.length >> 1] ?? centre[axis];
  return { map: centre.map, x: middle("x"), y: middle("y") + 2, z: middle("z") };
}

function spotsIn(value: unknown): Spot[] {
  if (Array.isArray(value)) return value.flatMap(spotsIn);
  if (!isRecord(value)) return [];
  if ("map" in value && "y" in value) return [value as unknown as Spot];
  return Object.values(value).flatMap(spotsIn);
}

function pointOf({ x, y, z }: Spot): number[] {
  return [x, y, z].map((value) => Math.round(value * 100) / 100);
}
