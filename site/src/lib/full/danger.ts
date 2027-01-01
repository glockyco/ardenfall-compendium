// How strong those are who attack a player at a place, in words.
import type { PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import { FIXED } from "./links.ts";
import { lower, span, upper } from "./words.ts";

type Place = Pick<PlaceDocument, "type" | "enemies">;
type Levels = NonNullable<PlaceDocument["enemies"]>["all"];

/** So many levels more than those of most enemies, and one stranger says more than all others together. */
const WIDE = 2;
/** `level 8 to 10` stays in one line, so that no number stands alone below it. */
const level = ({ from, to }: Levels) => `level ${span(from, to)}`.replaceAll(" ", FIXED);
const wider = ({ all, most }: NonNullable<PlaceDocument["enemies"]>) =>
  all.to - all.from - (most.to - most.from);

/** Nobody goes to a settlement to fight. */
const enemiesOf = ({ type, enemies }: Place) => (type === "Settlement" ? null : enemies);
/** Whether the levels of most enemies tell more than those of all. In a region, one cave can stretch them. */
const isMostly = (type: Place["type"], enemies: NonNullable<Place["enemies"]>) =>
  wider(enemies) > (type === "Region" ? 0 : WIDE);

/** Where there is room for one range: `Enemies of level 8 or 9` or `Most enemies are of level 9`. Null where nobody attacks. */
export function enemiesLine(place: Place): string | null {
  const enemies = enemiesOf(place);
  if (!enemies) return null;
  return isMostly(place.type, enemies)
    ? `Most enemies are of ${level(enemies.most)}`
    : `Enemies of ${level(enemies.all)}`;
}
/** With every level: `Level 8 or 9` or `Level 1 to 10, mostly 9`. */
export function allLevels(place: Place): string | null {
  const enemies = enemiesOf(place);
  if (!enemies) return null;
  const all = upper(level(enemies.all));
  return isMostly(place.type, enemies)
    ? `${all}, mostly ${span(enemies.most.from, enemies.most.to)}`
    : all;
}
/** Behind what a place is: `Dungeon, level 1 to 3` or `Place, mostly level 9`. */
export function withLevels(kind: string, place: Place): string {
  const enemies = enemiesOf(place);
  if (!enemies) return kind;
  return isMostly(place.type, enemies)
    ? `${kind}, mostly ${level(enemies.most)}`
    : `${kind}, ${level(enemies.all)}`;
}
/** Below the name of a place on its page: `Enemies of level 1 to 10, mostly 9`. */
export function enemiesInFull(place: Place): string | null {
  const levels = allLevels(place);
  return levels && `Enemies of ${lower(levels)}`;
}
