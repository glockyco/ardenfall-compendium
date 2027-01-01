import { isFloating, spotName } from "../../../../pipeline/src/publish/at-place.ts";
import { slug } from "./marks.ts";

/** The page of all floating islands. They belong to the places below them in the documents, and have no pages of their own. */
export const islandsPath = "/places/floating-islands";
/** `Northeast of Bisawa`, for a heading on that page. */
export const islandTitle = (name: string): string => {
  const side = spotName(name).replace(/^the floating island /, "");
  return side.charAt(0).toUpperCase() + side.slice(1);
};
export const islandId = (name: string): string => slug(islandTitle(name));

/** The page of a place. The name of a floating island leads to the part about it. */
export const placePath = ({
  address,
  name,
}: {
  readonly address: string;
  readonly name?: string;
}): string =>
  // prettier-ignore
  name !== undefined && isFloating(name) ? `${islandsPath}#${islandId(name)}` : `/places/${address}`;
