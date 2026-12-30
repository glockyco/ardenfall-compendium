import type { LoadedSnapshot } from "../snapshot/load.ts";
import { shownText } from "./text.ts";

type PlayableRace = LoadedSnapshot["snapshot"]["playableRaces"][number];

/** What talks and people call a race of the character creation, where that is another name. */
export const otherNamesOf = ({ rows }: LoadedSnapshot, { name, races }: PlayableRace): string[] => [
  ...new Set(races.flatMap(({ id }) => shownText(rows.race.get(id)?.name ?? null) ?? [])),
].filter((other) => other !== shownText(name)); // prettier-ignore

/**
 * What a player calls a race that a talk asks for. They chose it by the name of the character creation, and the talk
 * shows the other one, so both stand there, such as `Nayyar Elf (Sand Elf)`.
 */
export function choiceOf(loaded: LoadedSnapshot, called: string): string {
  const race = loaded.snapshot.playableRaces.find((each) => otherNamesOf(loaded, each).includes(called)); // prettier-ignore
  const chosen = shownText(race?.name ?? null);
  return chosen === null ? called : `${chosen} (${called})`;
}
