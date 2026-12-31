import { closedPlaces, words } from "./documents.server.ts";
import type { Piece } from "./links.ts";
import type { Row } from "./rows.ts";
import { capitalized } from "./words.ts";

// Places that people talk about or that players see behind an invisible wall, and that nobody gets to.

/** Where they stand in the list of places. */
export const closedPath = "/places#closed";
export const CLOSED = "You can't get there in this version.";

/** Each with what the game or the map says about it. */
export const closedRows = (): Row[] =>
  closedPlaces.map(({ name, address, opening }) => {
    const meaning = words.find((word) => word.name === name)?.meanings[0];
    const text =
      opening === null
        ? meaning
        : capitalized(opening.slice(opening.indexOf(" is ") + " is ".length));
    return { id: address, kind: "places", name, lines: text ? [[{ text }]] : [], spots: [] };
  });

/** For the page of the town from which players see one. */
export const closedBeside = (address: string): Piece[][] =>
  closedPlaces.flatMap(({ beside, opening }) =>
    beside === address && opening !== null ? [[{ text: `${opening} ${CLOSED}` }]] : [],
  );
