import { itemUrl } from "./itemlinks.server.ts";
import type {
  CastLink,
  Condition,
  Source,
  Spot,
} from "../../../../pipeline/src/publish/document.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { lookOf } from "./cast.server.ts";
import { items } from "./documents.server.ts";
import type { Piece } from "./links.ts";
import type { Look } from "./photos.ts";
import { isSteady, isUnconfirmed } from "./sources.ts";

/** One kind of thing that a player finds in a stash each time. */
export interface Thing {
  name: string;
  href: string;
  type: string;
  from: number;
  to: number;
  /** The value of one. */
  value: number;
  look?: Look;
  /** What wearing or carrying it does, for things whose name doesn't tell. */
  does?: string;
  /** Whether nothing else has it. */
  isOnly: boolean;
  conditions: readonly Condition[];
}
/** What lies together: in one chest, on one body, or loose within a few steps. */
export interface Stash {
  kind: Source["kind"];
  /** The chest, the body or the creature. Loose things have none. */
  from: string | null;
  page: CastLink | null;
  /** The name of the spot, such as `Floating island north of Westford`. */
  where: string;
  spot: Spot;
  things: Thing[];
  conditions: readonly Condition[];
}

/** So far apart loose things still count as one find, in metres. */
const TOGETHER = 3.5;
const has = (conditions: readonly Condition[], kind: Condition["kind"]) =>
  conditions.some((condition) => condition.kind === kind);
export const isOwned = ({ conditions }: Pick<Stash, "conditions">) => has(conditions, "theft");

/** Nobody goes anywhere for these. The complete lists of a place hold them. */
const DULL = /^(?:Miscellaneous|Ingredient|Food|Alcohol|Note|Clothing)$/;
/** The game sorts it with the spoons, but everyone needs it. */
const TOOL = "Lockpick";
export const isDull = ({ name, type, isOnly, value }: Thing) =>
  DULL.test(type) && name !== TOOL && !(isOnly && value >= 50);

/** Worn for what it does, which its name keeps to itself. */
const WORN = /^(?:Amulet|Ring|Backpack|Mask|Earring)$/;

/** Everything that a player finds each time, by the address of its place. */
const found = new Map<string, Stash[]>();
for (const { address, type, versions } of items.values())
  for (const { name, facts, sources } of versions) {
    const sure = sources.filter((source) => !isUnconfirmed(source));
    for (const source of sure) {
      const { kind, place, from: giver, page, amount, conditions, spots } = source;
      if (!place?.address || !isSteady(source) || /^(?:shop|reward|gift|recipe|start|plant|minko)$/.test(kind)) continue; // prettier-ignore
      const look = lookOf(address);
      const effect = WORN.test(type) ? facts.effects.find(({ grows }) => grows === null) : undefined; // prettier-ignore
      const thing: Thing = {
        name,
        href: itemUrl({ name, address }),
        type,
        from: amount.from,
        to: amount.to,
        value: facts.value,
        ...(look ? { look } : {}),
        ...(effect ? { does: effect.text } : {}),
        isOnly: sure.length === 1 && source.count === 1,
        conditions,
      };
      const own = found.get(place.address) ?? found.set(place.address, []).get(place.address)!;
      // Spots are rounded, so things in a heap share one. The rest of the count belongs to that heap.
      const [first] = spots;
      const isHeap = kind === "lying" && spots.every(({ x, z }) => Math.hypot(x - first!.x, z - first!.z) < TOGETHER); // prettier-ignore
      for (const [at, spot] of spots.entries()) {
        const many = isHeap && at === 0 ? source.count - spots.length + 1 : 1;
        const [from, to] = [many * amount.from, many * amount.to];
        // Several people can stand on one spot, and what they wear is another matter than what they carry.
        const near = own.find(
          (stash) =>
            stash.kind === kind &&
            stash.from === giver &&
            stash.spot.map === spot.map &&
            (kind === "lying"
              ? isOwned(stash) === has(conditions, "theft") &&
                Math.hypot(stash.spot.x - spot.x, stash.spot.z - spot.z) < TOGETHER
              : stash.spot.x === spot.x && stash.spot.z === spot.z),
        );
        const same = near?.things.find((other) => other.name === name && other.conditions.length === conditions.length); // prettier-ignore
        if (same) [same.from, same.to] = [same.from + from, same.to + to];
        else if (near) near.things.push({ ...thing, from, to });
        else own.push({ kind, from: giver, page, where: place.name, spot, things: [{ ...thing, from, to }], conditions }); // prettier-ignore
      }
    }
  }
const worthOf = ({ value, to, isOnly }: Thing) => value * to + (isOnly ? 100 : 0);
/** What a player came for stands first: a key, then what they wear or cast again and again, then what is used up. */
const RANKS = [
  /^Key$/,
  /^(?:Amulet|Ring|Backpack|Mask|Earring)$|(?:Armor|Weapon|bow|Stave|Slate)$/,
  /(?:Potion|Scroll|potion|Star|Arrow)$/,
  /^(?:Book|Recipe|Money)$/,
];
const rankOf = ({ name, type }: Thing) => {
  if (name === TOOL) return 2;
  const at = RANKS.findIndex((rank) => rank.test(type));
  return at < 0 ? RANKS.length : at;
};
export const inOrder = (things: readonly Thing[]) =>
  things.toSorted((a, b) => rankOf(a) - rankOf(b) || worthOf(b) - worthOf(a));
for (const own of found.values()) for (const stash of own) stash.things = inOrder(stash.things);

export const stashesIn = (address: string): readonly Stash[] => found.get(address) ?? [];
/** How much a stash is worth, for the order of several. */
export const worthOfAll = ({ things }: Stash) =>
  things.filter((thing) => !isDull(thing)).reduce((sum, thing) => sum + worthOf(thing), 0);

/** `3 `, `30 to 60 ` or nothing for a single one. */
const countOf = ({ from, to }: Thing) =>
  to === 1 ? "" : `${from === to ? grouped(to) : `${grouped(from)} to ${grouped(to)}`} `;
/** `4 Potions of Lesser Slowfall`. */
export const nameOf = (thing: Thing) =>
  thing.to === 1 || thing.name === "Diyuul"
    ? thing.name
    : /^(?:Potion|Scroll|Slate|Stave|Throwing Potion)\b/.test(thing.name)
      ? thing.name.replace(/^(Potion|Scroll|Slate|Stave|Throwing Potion)/, "$1s")
      : /s$/.test(thing.name)
        ? thing.name
        : `${thing.name}${/(?:ch|sh|x)$/.test(thing.name) ? "es" : "s"}`;
export const countedName = (thing: Thing) => `${countOf(thing)}${nameOf(thing)}`;
/** The things in one line, each a link. */
export function listed(things: readonly Thing[], most = 5): Piece[] {
  const shown = things.slice(0, most);
  const rest = things.length - shown.length;
  const before = (at: number) =>
    at === 0 ? "" : at === shown.length - 1 && rest === 0 ? " and " : ", ";
  return [
    ...shown.flatMap((thing, at) => [
      { text: `${before(at)}${countOf(thing)}` },
      { text: nameOf(thing), href: thing.href },
    ]),
    ...(rest > 0 ? [{ text: ` and ${rest} more` }] : []),
  ];
}
