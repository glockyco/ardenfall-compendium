// Who buys an item from a player, and for which share of its value.
import type { PersonDocument, Version } from "../../../../pipeline/src/publish/document.ts";
import { castUrl } from "./cast.server.ts";
import { people } from "./documents.server.ts";
import type { Piece } from "./links.ts";
import { confirmed, isTheft } from "./sources.ts";

/** The best price for one version. */
export interface Offer {
  value: number;
  /** Whether the merchants deal in such things, so that they pay the full share. */
  isOwn: boolean;
  /** Such as `to Hiamo or Gekki`, whoever has the most money first. */
  to: Piece[];
}

/** So many merchants stand by name. */
const MOST = 2;
type Merchant = PersonDocument & { buys: NonNullable<PersonDocument["buys"]> };
const merchants = [...people.values()]
  .filter((person): person is Merchant => person.buys !== null && person.unconfirmed === null)
  .toSorted((a, b) => b.buys.money - a.buys.money || a.name.localeCompare(b.name, "en"));

function named(list: readonly Merchant[]): Piece[] {
  const shown = list.slice(0, list.length === MOST + 1 ? MOST + 1 : MOST);
  const rest = list.length - shown.length;
  return [
    ...shown.flatMap(({ name, address }, at): Piece[] => {
      const href = castUrl({ kind: "person", name, address });
      const isLast = at === shown.length - 1 && rest === 0;
      return [
        { text: at === 0 ? "to " : isLast ? " or " : ", " },
        { text: name, ...(href ? { href } : {}) },
      ];
    }),
    ...(rest > 0 ? [{ text: ` and ${rest} others` }] : []),
  ];
}

/** Null for what nobody takes: a thing without a value, and one that a quest keeps with the player. */
export function offerOf({ facts, dealers, sources }: Version): Offer | null {
  const { value, questItem, illegal } = facts;
  if (value === 0 || questItem) return null;
  const all = merchants.filter(({ buys }) => !illegal || buys.takesStolen);
  const own = all.filter(({ address, kind }) => dealers.some((dealer) => dealer.address === address && dealer.kind === kind)); // prettier-ignore
  const buyers = own.length > 0 ? own : all;
  if (buyers.length === 0) return null;
  const isStolen = confirmed(sources).some(isTheft);
  const takers = all.filter(({ buys }) => buys.takesStolen);
  return {
    value,
    isOwn: own.length > 0,
    to: [
      ...named(buyers),
      // Of a stolen thing, the best price is no use when only someone else takes it.
      ...(isStolen && takers.length > 0 && buyers.some(({ buys }) => !buys.takesStolen)
        ? [{ text: ". If you stole it, only " }, ...named(takers).slice(1), { text: ` buy${takers.length === 1 ? "s" : ""} it` }] // prettier-ignore
        : []),
    ],
  };
}
