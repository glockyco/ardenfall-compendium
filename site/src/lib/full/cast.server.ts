import type {
  CastItem,
  CastLink,
  Condition,
  CreatureDocument,
  Habitat,
  PersonDocument,
  Version,
} from "../../../../pipeline/src/publish/document.ts";
import { isDemo } from "#lib/build.ts";
import { guards } from "#lib/guide/mechanics.ts";
import { WAY_THERE } from "../../../../pipeline/src/reach/away.ts";
import { items, people, placeDocuments } from "./documents.server.ts";
import { kindOf } from "./kinds.ts";
import { linked, type Piece } from "./links.ts";
import { photosOf } from "./photos.server.ts";
import { type Look, type Photo, isLong, thumbOf } from "./photos.ts";
import { iconUrl } from "./pictures.ts";

// What the pages, the lists and the links of people and creatures share.

export const doubtOf = (conditions: readonly Condition[]) =>
  conditions.find(({ kind }) => kind === "unconfirmed")?.text;
/**
 * Where something out of reach lies, such as "About 9 m below." Only such a doubt has a short form of its own,
 * and it belongs on the row that it is about.
 */
const awayOf = (conditions: readonly Condition[]) =>
  conditions.find(({ kind, short }) => kind === "unconfirmed" && short !== "Unconfirmed")?.text;
/** Why rows are uncertain, in the words that several of them share. It stands once above them. */
export const reasonOf = (conditions: readonly Condition[]) =>
  awayOf(conditions) ? WAY_THERE : doubtOf(conditions);
/** The line of a row about where its things lie. None when they lie differently, because the map tells more. */
export function awayLine(rows: readonly { readonly conditions: readonly Condition[] }[]) {
  const [away, ...others] = new Set(rows.map(({ conditions }) => awayOf(conditions)));
  return away && others.length === 0 ? [[{ text: away }]] : [];
}
export const isSure = ({ conditions }: { readonly conditions: readonly Condition[] }) =>
  doubtOf(conditions) === undefined;

/** Whether nothing and nobody else has it. Several versions can have one name, and a player sees only that. */
export function onlyWith(kind: CastLink["kind"], address: string, { item }: CastItem): boolean {
  const sources = (items.get(item.address ?? "")?.versions ?? [])
    .filter(({ name }) => name === item.name)
    .flatMap((version) => version.sources);
  return sources.length > 0 && sources.every(({ page }) => page?.kind === kind && page.address === address); // prettier-ignore
}

/** What someone carries that a player gets nowhere else: a key that opens something, a text or good gear. */
export const treasuresOf = ({ address, carries }: PersonDocument): CastItem[] =>
  carries.filter(
    (row) =>
      onlyWith("person", address, row) &&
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

/**
 * Whether there is something to tell about someone: they trade, train, heal, take bounties, carry travelers, take part in a quest,
 * give something away or are the only one to carry something. Everyone else stands on the page of their place
 * and on the map. What one of a hundred bandits carries says nothing about the others, so it counts only for
 * a single person.
 */
function isNotable(person: PersonDocument): boolean {
  const { sells, teaches, services, rides, quests, gives, takes, losses } = person;
  return (
    isGuard(person) ||
    [sells, teaches, services, rides, quests, takes, losses].some(({ length }) => length > 0) ||
    gives.some(isSure) ||
    (countOf(person) === 1 && treasuresOf(person).length > 0)
  );
}

/** Everyone with a page, by their address. */
export const notable = new Map([...people].filter(([, person]) => isNotable(person)));

/** The page of someone. Undefined for a person about whom there is nothing to tell. */
export function castUrl(page: CastLink | null): string | undefined {
  if (page === null) return undefined;
  if (page.kind === "creature") return `/creatures/${page.address}`;
  return notable.has(page.address) ? `/people/${page.address}` : undefined;
}

/** Someone of whom there is only one, by the address of their page. */
export function whoOf(page: CastLink | null | undefined): { who?: string } {
  const person = page?.kind === "person" ? people.get(page.address) : undefined;
  return person && countOf(person) === 1 ? { who: person.address } : {};
}

/** The pages of everyone who has one of these things, by `kind/address`. */
export function castUrlsOf(versions: readonly Pick<Version, "sources">[]): Record<string, string> {
  const pages = versions.flatMap(({ sources }) => sources.flatMap(({ page }) => page ?? []));
  return Object.fromEntries(
    pages.flatMap((page) => {
      const url = castUrl(page);
      return url ? [[`${page.kind}/${page.address}`, url]] : [];
    }),
  );
}

/**
 * What a player needs, in one sentence. Leaves out what nobody can act on and what
 * the text beside it says.
 */
export function neededFor(conditions: readonly Condition[]): string | null {
  const needs = conditions.flatMap(
    ({ kind, text }) =>
    kind === "needs" && text.startsWith("Needs ") ? text.slice(6).replace(/\.$/, "").replace(/\. Or: Needs /g, " or ") : [], // prettier-ignore
  );
  const [first, ...others] = needs;
  if (first === undefined) return null;
  // "a, and b or c" keeps the choice apart from what is needed in any case.
  return `Needs ${[first, ...others].join(needs.some((need) => / or /.test(need)) ? ", and " : " and ")}.`;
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
  return thumbOf(pictureOf(address)) ?? (item.icon ? iconUrl(item.icon) : undefined);
}

const placeCalled = new Map([...placeDocuments].map(([address, { name }]) => [name, address]));
/** The names of the places where someone is, for a text that names them, and of those that they are near or north of. */
export const placeNames = (places: readonly Habitat[]) =>
  [
    ...new Set(
      places.flatMap(({ place: { name, address } }) => [
        address,
        placeCalled.get(name.replace(/^(?:Near|\p{L}+ of) /u, "")) ?? address,
      ]),
    ),
  ].map((address) => ({ name: placeDocuments.get(address)!.name, href: `/places/${address}` }));

/** The first sentence, with links to the places in it. */
export const openingOf = (
  { name, opening, places }: PersonDocument | CreatureDocument,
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
