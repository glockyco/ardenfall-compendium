import type {
  CastItem,
  CastLink,
  Condition,
  CreatureDocument,
  Habitat,
  ItemDocument,
  PersonDocument,
} from "../../../../pipeline/src/publish/document.ts";
import { sharedConditions } from "../../../../pipeline/src/publish/hints.ts";
import { isDemo } from "#lib/build.ts";
import { guards } from "#lib/guide/mechanics.ts";
import { items, people, placeDocuments, titleOf } from "./documents.server.ts";
import { kindOf } from "./kinds.ts";
import { linked, type Piece } from "./links.ts";
import { photosOf } from "./photos.server.ts";
import { type Look, type Photo, isLong, thumbOf } from "./photos.ts";
import { iconUrl } from "./pictures.ts";

// What the pages, the lists and the links of people and creatures share.

/** How high or how far from the paths the things of a row lie, such as "About 9 m above the ground.". */
export function awayLine(rows: readonly { readonly conditions: readonly Condition[] }[]) {
  const all = sharedConditions(rows.map(({ conditions }) => conditions));
  return all.flatMap(({ kind, text }) => (kind === "away" ? [[{ text }]] : []));
}
/** The rides that someone takes a player on. Whoever turns everyone away says so on their own page. */
export const isTaken = ({ refusal }: { readonly refusal: string | null }) => refusal === null;

/** Whether nothing and nobody else has it. Several versions can have one name, and a player sees only that. */
export function onlyWith(address: string, { item }: CastItem): boolean {
  const sources = (items.get(item.address ?? "")?.versions ?? [])
    .filter(({ name }) => name === item.name)
    .flatMap((version) => version.sources);
  return sources.length > 0 && sources.every(({ page }) => page?.kind === "person" && page.address === address); // prettier-ignore
}

/** What someone carries that a player gets nowhere else: a key that opens something, a text or good gear. */
export const treasuresOf = ({ address, carries }: PersonDocument): CastItem[] =>
  carries.filter(
    (row) =>
      onlyWith(address, row) &&
      (row.value >= 25 || /^(?:Key|Quest item|Note|Book|Recipe)$/.test(row.type)),
  );

/** How many people a page is about. Someone whom a quest brings to another spot is still one person. */
export function countOf({ places }: PersonDocument): number {
  const atStart = places.filter(
    ({ conditions }) => !conditions.some(({ kind }) => kind === "later"),
  );
  return atStart.length === 0 ? 1 : atStart.reduce((sum, { most }) => sum + most, 0);
}

/** Whether they take a player's bounty. The documents don't say it, only our rules of the Demo. */
export const isGuard = ({ name }: PersonDocument) => isDemo && guards.includes(name);

/** The page of someone. Undefined for a person who has no document. */
export function castUrl(page: CastLink | null): string | undefined {
  if (page === null) return undefined;
  if (page.kind === "creature") return `/creatures/${page.address}`;
  return people.has(page.address) ? `/people/${page.address}` : undefined;
}

/** Someone of whom there is only one, by the address of their page. */
export function whoOf(page: CastLink | null | undefined): { who?: string } {
  const person = page?.kind === "person" ? people.get(page.address) : undefined;
  return person && countOf(person) === 1 ? { who: person.address } : {};
}

/**
 * What a player needs, in one sentence. Leaves out what nobody can act on and what
 * the text beside it says.
 */
export function neededFor(conditions: readonly Condition[]): string | null {
  const asks = conditions.flatMap((one) =>
    one.kind === "needs" && (one.ask?.form === "has" || one.ask?.form === "plays") ? one.ask : [],
  );
  if (asks.length === 0) return null;
  // "a, and b or c" keeps the choice apart from what is needed in any case.
  const between = asks.some(({ isEither }) => isEither) ? ", and " : " and ";
  return `Needs ${asks.map(({ words }) => words).join(between)}.`;
}

/**
 * The picture of an item. All potions stand in the same few bottles, so only their symbol says which one it is.
 */
export function pictureOf(address: string | null): Photo | undefined {
  const type = address === null ? "" : (items.get(address)?.type ?? "");
  const photo = address === null || /potion$/i.test(type) ? undefined : photosOf("item", address).cutout; // prettier-ignore
  if (!photo) return undefined;
  // All weapons lie across, slim or broad, so that they look alike.
  const isWeapon = kindOf(type).id === "weapons" || type.endsWith("Stave");
  return isLong(photo) || (isWeapon && photo.width / photo.height < 0.75)
    ? { ...photo, isAcross: true }
    : photo;
}
/** How a row shows an item. Everywhere it is the same picture, or else the same symbol. */
export function lookOf(address: string | null): Look | undefined {
  const item = address === null ? undefined : items.get(address);
  if (item === undefined) return undefined;
  const made = madeBy(item);
  return (
    thumbOf(pictureOf(address)) ??
    (made === null ? undefined : lookOf(made)) ??
    // The game has three dots for these, which look like a picture that is missing.
    (item.type === "Quest item" ? QUEST_ITEM : item.icon ? iconUrl(item.icon) : undefined)
  );
}
const QUEST_ITEM = "/quest-item.svg";
/** The address of what a recipe makes. All recipes have the same symbol, so a list tells them apart by that. */
export const madeBy = ({ versions }: ItemDocument): string | null =>
  versions[0]?.facts.teaches?.products.find(({ item }) => item.address !== null && items.has(item.address))?.item.address ?? null; // prettier-ignore

const placeCalled = new Map([...placeDocuments].map(([address, { name }]) => [name, address]));
/** The names of the places where someone is, for a text that names them, and of those that they are near or north of. */
const placeNames = (places: readonly Habitat[]) =>
  [
    ...new Set(
      places.flatMap(({ place: { name, address } }) => [
        address,
        placeCalled.get(name.replace(/^(?:Near|\p{L}+ of) /u, "")) ?? address,
      ]),
    ),
  ].flatMap((address) => {
    const place = placeDocuments.get(address)!;
    // The sentence says what sets a place apart, and its link holds all of that.
    return [...new Set([titleOf(place), place.name])].map((name) => ({ name, href: `/places/${address}` })); // prettier-ignore
  });

/** The first sentence, with links to the places in it. */
export const openingOf = (
  { name, opening, places }: Pick<CreatureDocument, "name" | "opening" | "places">,
  others: readonly { name: string; href: string }[] = [],
): Piece[] =>
  // Someone can have the name of the place, such as a merchant in a merchant's camp.
  linked(
    opening,
    [...placeNames(places), ...others].filter((other) => other.name !== name),
  );

/** The picture that stands for someone in a list: the figure alone, so that all cards look alike. */
export function faceOf(kind: CastLink["kind"], address: string): Photo | undefined {
  const { scene, cutout } = photosOf(kind, address);
  return cutout ?? scene;
}
export const isCutout = (kind: CastLink["kind"], address: string) =>
  photosOf(kind, address).cutout !== undefined;
