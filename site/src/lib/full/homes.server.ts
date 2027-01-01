// Whose home a door leads to. In the files most doors of a village have the same name, such as `Door`.
import type { Spot } from "../../../../pipeline/src/publish/document.ts";
import { people, placeDocuments } from "./documents.server.ts";
import { homeAt } from "./homes.ts";

const homes = [...people.values()].flatMap(({ name, day, home }) => {
  const bed = day?.parts.find(({ act, isAtHome }) => act === "sleep" && isAtHome)?.spot;
  return home && bed ? [{ name, map: bed.map, ground: home.ground }] : [];
});

/** How many doors have each name. */
const doors = new Map<string, number>();
for (const { doors: all, ways } of placeDocuments.values())
  for (const { name, count } of [
    ...all,
    ...ways.flatMap(({ out }) => (out ? [{ name: out.door ?? "Door", count: 1 }] : [])),
  ])
    doors.set(name, (doors.get(name) ?? 0) + count);

/** The name of a door, or of whoever lives behind it when other doors share that name. */
export const doorName = (name: string, spot: Spot): string =>
  (doors.get(name) === 1 ? null : homeAt(homes, spot)) ?? name;

/** Doors that share a row, apart again where they lead to homes of different people. */
export const apart = <
  T extends { readonly name: string; readonly count: number; readonly spots: readonly Spot[] },
>(
  row: T,
): T[] =>
  [...Map.groupBy(row.spots, (spot) => doorName(row.name, spot))].map(([name, spots], _, all) => ({
    ...row,
    name,
    spots,
    count: all.length === 1 ? row.count : spots.length,
  }));
