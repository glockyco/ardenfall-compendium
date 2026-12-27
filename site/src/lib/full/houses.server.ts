// The houses and stalls of a village, whose outlines the guide holds. The game calls each door only a door.
import type { Source, Spot } from "../../../../pipeline/src/publish/document.ts";
import { isDemo } from "#lib/build.ts";
import { places as told, type House, type PlaceText } from "../guide/places.ts";

/** What someone wrote about a place. Only the Demo has it. */
export const textAbout = (address: string): PlaceText | undefined => (isDemo ? told[address] : undefined); // prettier-ignore
type Point = Pick<Spot, "x" | "z">;
export const isInside = ({ x, z }: Point, [west, east, south, north]: House["box"]) =>
  x > west && x < east && z > south && z < north;
/** The house whose box holds a spot of a place. */
export const houseAt = (address: string, spot: Point): House | undefined =>
  textAbout(address)?.houses?.find(({ box }) => isInside(spot, box));

/** `in Hiamo's house` or `at Hiamo's stall`, where all of a source is there. */
export function insideOf({ place, spots }: Pick<Source, "place" | "spots">): string | null {
  const address = place?.address;
  const [first, ...others] = spots;
  const house = address && first ? houseAt(address, first) : undefined;
  if (!house || others.some((spot) => houseAt(address!, spot) !== house)) return null;
  return `${house.owner ? "in" : "at"} ${house.name}`;
}
