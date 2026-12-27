import { factions } from "./documents.server.ts";

/** The page of a faction. The only one of a game has it on the list. */
export const factionUrl = (address: string) =>
  factions.size > 1 ? `/factions/${address}` : "/factions";

/** The faction of this name with its page. A town can have the name of one. */
export function factionNamed(name: string): { name: string; href: string } | undefined {
  const found = [...factions.values()].find((faction) => faction.name === name);
  return found && { name, href: factionUrl(found.address) };
}
