// Whose home a spot lies in.
import type { Reach, Spot } from "../../../../pipeline/src/publish/document.ts";
import { isOn } from "../map/reach.ts";
import { and } from "./words.ts";

export interface Home {
  readonly name: string;
  readonly map: Spot["map"];
  readonly ground: Reach;
}
/** More people than this sleep in a barracks, which is the home of none of them. */
const MOST = 2;

export function homeAt(
  homes: readonly Home[],
  { map, x, z }: Pick<Spot, "map" | "x" | "z">,
): string | null {
  const names = homes.filter((home) => home.map === map && isOn(home.ground, { x, z })).map(({ name }) => name); // prettier-ignore
  if (names.length === 0 || names.length > MOST) return null;
  return names.length === 1 ? `${names[0]!}'s home` : `Home of ${and(names)}`;
}
