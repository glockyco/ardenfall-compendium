import { factions } from "./documents.server.ts";

/** The page of a faction. */
export const factionUrl = (address: string) => `/factions/${address}`;

/** The faction of this name with its page. A town can have the name of one. */
export function factionNamed(name: string): { name: string; href: string } | undefined {
  const found = [...factions.values()].find((faction) => faction.name === name);
  return found && { name, href: factionUrl(found.address) };
}
