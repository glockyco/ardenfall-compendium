import type { Condition } from "./document.ts";

/** For a condition whose sentence names nothing that has a page. */
export const UNNAMED: Pick<Condition, "items" | "factions" | "quests" | "people"> = {
  items: [],
  factions: [],
  quests: [],
  people: [],
};
