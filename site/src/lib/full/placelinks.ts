import { isFloating, spotName, START_SPOT } from "../../../../pipeline/src/publish/at-place.ts";
import { firstHourPath } from "#lib/site.ts";
import { slug } from "./marks.ts";

/** The page of all floating islands. They belong to the places below them in the documents, and have no pages of their own. */
export const islandsPath = "/places/floating-islands";
/** `Northeast of Bisawa`, for a heading on that page. */
export const islandTitle = (name: string): string => {
  const side = spotName(name).replace(/^the floating island /, "");
  return side.charAt(0).toUpperCase() + side.slice(1);
};
export const islandId = (name: string): string => slug(islandTitle(name));

/**
 * The page of a place. The name of a floating island leads to the part about it, and the beach on which the game starts
 * to the guide that begins there. In the documents it belongs to the town at the other end of the cave.
 */
export const placePath = ({
  address,
  name,
}: {
  readonly address: string;
  readonly name?: string;
}): string =>
  name === START_SPOT
    ? firstHourPath
    : name !== undefined && isFloating(name)
      ? `${islandsPath}#${islandId(name)}`
      : `/places/${address}`;
