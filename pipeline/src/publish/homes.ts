import type { AreaShape, Door, Person, Position } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { nameOfCharacter } from "./cast.ts";
import { listed, shownText } from "./text.ts";

/** Where someone goes to bed in a home of their own. Null for whoever has none. */
export const homeOf = ({ routines }: Person): AreaShape | null =>
  routines.find(({ uses, place }) => uses.includes("aio_bed") && place?.anchor === "home")?.place
    ?.shape ?? null;

/** Whether a spot lies in an area, seen from above. */
export function isIn({ position, radius, width, depth }: AreaShape, at: Position): boolean {
  if (at.map.id !== position.map.id) return false;
  const [x, z] = [at.x - position.x, at.z - position.z];
  if (radius !== null) return Math.hypot(x, z) <= radius;
  return [width, depth].every(
    (edge) => edge !== null && Math.abs(x * edge.x + z * edge.z) <= (edge.x ** 2 + edge.z ** 2) / 2,
  );
}

/** More people than this sleep in a barracks, which is the home of none of them. */
const MOST = 2;

/**
 * Who lives behind each door, by its id. In the files most doors of a village share a name, such as `Door`. A door with
 * a name of its own, such as `Shuncho General Store`, says more than the names of those who sleep there.
 */
export function ownersOfDoors({
  snapshot,
  rows,
}: LoadedSnapshot): ReadonlyMap<string, readonly string[]> {
  const times = (all: readonly string[]) => new Map([...Map.groupBy(all, (one) => one)].map(([name, same]) => [name, same.length])); // prettier-ignore
  const doorName = ({ name }: Door) => shownText(name) ?? "Door";
  const doors = times(snapshot.doors.map(doorName));
  const people = snapshot.people.map((person) => ({ name: nameOfCharacter(rows, person.facts), home: homeOf(person) })); // prettier-ignore
  const names = times(people.map(({ name }) => name));
  return new Map(
    snapshot.doors.flatMap((door) => {
      if (doors.get(doorName(door)) === 1) return [];
      const inside = people.filter(({ home }) => home !== null && isIn(home, door.position));
      // Nobody tells one of several villagers of the same name from the others.
      const owners = inside.map(({ name }) => name).filter((name) => names.get(name) === 1);
      return inside.length > MOST || owners.length === 0 ? [] : [[door.id, owners.toSorted()]];
    }),
  );
}

/** Such as `Hiamo's home` or `Home of Delver Nisa and Iago the Old`. */
export const homeNamed = (owners: readonly string[]): string =>
  owners.length === 1 ? `${owners[0]!}'s home` : `Home of ${listed(owners, "and")}`;
