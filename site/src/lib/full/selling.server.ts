// Who buys an item from a player, and for which share of its value.
import { capitalized } from "./words.ts";
import type { PersonDocument, Version } from "../../../../pipeline/src/publish/document.ts";
import { castUrl } from "./cast.server.ts";
import { people } from "./documents.server.ts";
import type { Piece } from "./links.ts";
import { isTheft } from "./sources.ts";

/** The best price for one version. */
export interface Offer {
  value: number;
  /** Whether the merchants deal in such things, so that they pay the full share. */
  isOwn: boolean;
  /** Such as `from Hiamo or Gekki`, whoever has the most money first. */
  to: Piece[];
  /** The same as sentences, such as `Hiamo and Gekki pay the most for it.`, or `You can sell it to Hiamo or Gekki.` where nobody pays less. */
  best: Piece[][];
}

/** So many merchants stand by name. */
const MOST = 2;
type Merchant = PersonDocument & { buys: NonNullable<PersonDocument["buys"]> };
const everyone = [...people.values()]
  .filter((person): person is Merchant => person.buys !== null)
  .toSorted((a, b) => b.buys.money - a.buys.money || a.name.localeCompare(b.name, "en"));
/** Everyone who takes stolen things. */
const fences = everyone.filter(({ buys }) => buys.takesStolen);

function named(list: readonly Merchant[], last = "or"): Piece[] {
  const shown = list.slice(0, list.length === MOST + 1 ? MOST + 1 : MOST);
  const rest = list.length - shown.length;
  return [
    ...shown.flatMap(({ name, address }, at): Piece[] => {
      const href = castUrl({ kind: "person", name, address });
      const isLast = at === shown.length - 1 && rest === 0;
      return [
        { text: at === 0 ? "" : isLast ? ` ${last} ` : ", " },
        { text: name, ...(href ? { href } : {}) },
      ];
    }),
    ...(rest > 0 ? [{ text: ` and ${rest} others` }] : []),
  ];
}

/**
 * Null for what nobody takes: a thing without a value, one that a quest keeps with the player, and money itself. Nobody
 * can sell what nobody can get.
 */
export function offerOf(type: string, { facts, dealers, sources }: Version): Offer | null {
  const { value, questItem, illegal } = facts;
  if (value === 0 || questItem || type === "Money" || sources.length === 0) return null;
  const all = everyone.filter(({ buys }) => !illegal || buys.takesStolen);
  const own = all.filter(({ address, kind }) => dealers.some((dealer) => dealer.address === address && dealer.kind === kind)); // prettier-ignore
  const buyers = own.length > 0 ? own : all;
  if (buyers.length === 0) return null;
  const isStolen = sources.some(isTheft);
  // Of a stolen thing, the best price is no use when only someone else takes it.
  const stolen: Piece[] =
    isStolen && fences.length > 0 && buyers.some(({ buys }) => !buys.takesStolen)
      ? [{ text: "If it's stolen, only " }, ...named(fences, "and"), { text: ` buy${fences.length === 1 ? "s" : ""} it.` }] // prettier-ignore
      : [];
  const stop = { text: "." };
  /** Names help only as long as a player has to look for the right one. */
  const isCrowd = buyers.length > MOST + 1 && 2 * buyers.length > everyone.length;
  const crowd = buyers.length === everyone.length ? "every merchant" : "most merchants";
  return {
    value,
    isOwn: own.length > 0,
    to: [
      { text: "from " },
      ...(isCrowd ? [{ text: crowd }] : named(buyers)),
      ...(stolen.length > 0 ? [{ text: ". " }, ...stolen] : []),
    ],
    best: [
      isCrowd
        ? [{ text: `${capitalized(crowd)} ${crowd.startsWith("every") ? "pays" : "pay"} these prices` }, stop]
        : buyers.length === all.length
        ? [{ text: "You can sell it to " }, ...named(buyers), stop]
        : [...named(buyers, "and"), { text: ` pay${buyers.length === 1 ? "s" : ""} the most for it` }, stop], // prettier-ignore
      ...(stolen.length > 0 ? [stolen] : []),
    ],
  };
}
