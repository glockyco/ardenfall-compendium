import type { DayPart, PersonDocument } from "../../../../pipeline/src/publish/document.ts";
import { isDemo } from "#lib/build.ts";
import { days, daysOfMany } from "#lib/guide/days.ts";
import { people } from "./documents.server.ts";
import type { Row } from "./rows.ts";

const seen = isDemo ? days : {};
for (const [address, parts] of Object.entries(seen))
  for (const hour of Object.keys(parts))
    if (!people.get(address)?.day?.parts.some(({ from }) => from === Number(hour)))
      throw new Error(`no part of the day of "${address}" begins at ${hour}:00`);

/** What someone does in a part of their day, on their own page and on that of the place. Undefined where nobody has seen it. */
export const seenDoing = (address: string, from: number): string | undefined =>
  seen[address]?.[from];
/** The same in the words of the documents, where nobody has seen it. */
export const doingOf = (address: string, { from, doing }: DayPart) =>
  seenDoing(address, from) ?? doing;
/** Such as `6:00 to 12:00`: when someone does what they do at this hour. Null for who does the same all day. */
export function hoursAt(address: string, hour = 9): string | null {
  const part = people.get(address)?.day?.parts.find(({ from, to }) => from <= hour && to > hour);
  return part && part.to - part.from < 24 ? `${part.from}:00 to ${part.to % 24}:00` : null;
}

/** Where each of several people of one name is through the day. Empty for a single person. */
export const dayOfEach = ({ address, places }: PersonDocument): Row[] =>
  ((isDemo && daysOfMany[address]) || []).map(({ name, at, parts }, index) => {
    const spots = places.flatMap((place) => place.spots).filter(({ x, z }) => `${Math.round(x)},${Math.round(z)}` === at); // prettier-ignore
    if (spots.length !== 1) throw new Error(`nobody of "${address}" is at ${at}`);
    return {
      id: `one-${index}`,
      kind: "people",
      name,
      lines: parts.map(([hours, does]) => [{ text: `${hours}: ${does}` }]),
      spots,
    };
  });
