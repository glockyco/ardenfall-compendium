// The site uses these too, so whoever makes such a name and whoever reads it share them.

const BODY = "Body of ";
/** The name of a body that a player searches, such as `Body of Ann`. */
export const bodyOf = (name: string): string => `${BODY}${name}`;
/** Whose body has this name. Null for anything else. */
export const whoseBody = (name: string): string | null =>
  name.startsWith(BODY) ? name.slice(BODY.length) : null;

/** A merchant who has another name in every game. */
export const MERCHANT = "Merchant";
const STRANGER = "Stranger";
/** Everyone else with such a name, by the faction that they belong to. */
export const strangerOf = (faction: string | null): string =>
  faction === null ? STRANGER : `${STRANGER} (${faction})`;
/** The faction in the name of a stranger. Null for a stranger without one, and undefined for anyone else. */
export function factionOfStranger(name: string): string | null | undefined {
  if (name === STRANGER) return null;
  const start = `${STRANGER} (`;
  return name.startsWith(start) ? name.slice(start.length, -1) : undefined;
}
export const isNameless = (name: string): boolean =>
  name === MERCHANT || factionOfStranger(name) !== undefined;
