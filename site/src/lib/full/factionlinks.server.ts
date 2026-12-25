import { factions } from "./documents.server.ts";

/** The part of the page of all factions that is about one of them. */
export const factionUrl = (address: string) => `/factions#${address}`;

/** The faction of this name with its part of the page. A town can have the name of one. */
export function factionNamed(name: string): { name: string; href: string } | undefined {
  const found = [...factions.values()].find((faction) => faction.name === name);
  return found && { name, href: factionUrl(found.address) };
}
