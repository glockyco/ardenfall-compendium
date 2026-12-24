import type { Quest } from "../../../contract/generated/snapshot.ts";
import { shownText } from "./text.ts";

/** The name of a quest that the journal shows. */
export function questName(quest: Quest | null): string | null {
  if (quest === null || quest.hiddenInJournal || (quest.name ?? "").includes("_")) return null;
  return shownText(quest.name);
}
