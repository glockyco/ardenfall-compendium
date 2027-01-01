import type { GuessDocument, PlaceDocument } from "./document.ts";

/**
 * A picture that someone chose for the guessing game, as `guesses.json` lists it. `x` and `y` are the spot of the camera
 * in metres to the east and to the north.
 */
export interface ChosenGuess {
  readonly address: string;
  readonly place: string;
  readonly isEasy?: boolean;
  readonly x: number;
  readonly y: number;
}

/** So far from the middle of its place, a picture can't show it, so one of the two has moved in the game. */
const FARTHEST = 250;

/** The pictures of the guessing game with the region of each place, and why the list no longer fits the game. */
export function publishGuesses(
  chosen: readonly ChosenGuess[],
  places: readonly Pick<PlaceDocument, "address" | "region" | "centre">[],
): { documents: GuessDocument[]; problems: string[] } {
  const known = new Map(places.map((place) => [place.address, place]));
  const documents: GuessDocument[] = [];
  const problems: string[] = [];
  for (const { address, place: at, isEasy = false, x, y } of chosen) {
    const place = known.get(at);
    const centre = place?.centre;
    if (!place?.region || centre?.map !== "world")
      problems.push(`guesses.json: ${address} shows ${at}, which is no place in a region`);
    else if (Math.hypot(centre.x - x, centre.z - y) > FARTHEST)
      problems.push(`guesses.json: ${address} was taken more than ${FARTHEST} m from ${at}`);
    else documents.push({ address, place: at, region: place.region.name, isEasy, x, y });
  }
  return { documents, problems };
}
