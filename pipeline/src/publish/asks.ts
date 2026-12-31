import type { Condition, Link, NeedCondition } from "./document.ts";
import { capitalized, listed, uncapitalized, unique } from "./text.ts";
import { UNNAMED } from "./unnamed.ts";

/** One thing that a player has or is, in words such as `Speech 40`, with what it stands for. */
export interface Demand {
  readonly words: string;
  readonly of:
    | { readonly kind: "stat"; readonly id: string; readonly points: number }
    | { readonly kind: "trait" | "race"; readonly names: readonly string[] }
    /** Any one of them will do. */
    | { readonly kind: "item"; readonly names: readonly string[]; readonly count: number }
    | { readonly kind: "standing"; readonly faction: string | null }
    | { readonly kind: "money" };
}

/** What has to hold together. */
export type DemandSet = readonly Demand[];

/** What someone asks for at one point of a conversation. */
export interface Ask {
  /** `gives` for what a player hands over, and `if` for what a new character has and can lose. */
  readonly form: "has" | "gives" | "if";
  /** Without the words of its form, such as `Speech 40 or Strength 12`. */
  readonly words: string;
  /** Each one is enough. Empty for what isn't a matter of having something. */
  readonly ways: readonly DemandSet[];
  readonly itemIds: readonly string[];
  /** The factions that the words name. */
  readonly factions: readonly string[];
  /** Whether it is money that a player only has to show. */
  readonly isKept?: boolean;
}

/** An ask in the middle of a sentence. */
export const textOf = ({ form, words }: Ask): string =>
  form === "has" ? words : form === "gives" ? `you hand over ${words}` : `if ${words}`;

export const wordsOf = (set: DemandSet): string => set.map(({ words }) => words).join(" and ");

/** Every way to do all of these, each of which has several ways. */
export function together(parts: readonly (readonly DemandSet[])[]): readonly DemandSet[] {
  return parts.reduce<readonly DemandSet[]>(
    (sets, ways) => sets.flatMap((set) => ways.map((way) => [...set, ...way])),
    [[]],
  );
}

/** The words of a check with what they stand for. */
export const askOf = (
  ways: readonly DemandSet[],
  words: string,
  itemIds: readonly string[],
): Ask => ({
  form: "has",
  words,
  ways,
  itemIds,
  factions: [
    ...new Set(ways.flat().flatMap(({ of }) => (of.kind === "standing" ? (of.faction ?? []) : []))),
  ],
});

const isEither = ({ ways }: Ask): boolean =>
  ways.length > 1 || ways.some((set) => set.some(({ of }) => "names" in of && of.names.length > 1));

export function needCondition(
  ask: Ask,
  /** What someone does who does it for everyone but a few, such as `Sells to you`. */
  does: string,
  link: (itemId: string) => Link | null,
): NeedCondition {
  const { form, words, itemIds, factions, ways, isKept } = ask;
  const isRace = ways.at(-1)?.at(-1)?.of.kind === "race";
  const told = {
    has: {
      text: isKept ? `You need ${words}, but you keep them.` : `Needs ${words}.`,
      short: capitalized(words.replace(/^the /, "")),
    },
    gives: { text: `You hand over ${words}.`, short: `Hand over ${words}` },
    if: { text: `Only ${uncapitalized(does)} if ${words}.`, short: `If ${words}` },
  }[form];
  return {
    ...UNNAMED,
    ...told,
    kind: "needs",
    items: itemIds.flatMap((id) => link(id) ?? []),
    factions,
    ask: { form: isRace ? "plays" : form, words, isEither: isEither(ask) },
    until: null,
  };
}

/** A sentence about people that fits into no other one. */
export const plainNeed = (text: string, people: readonly string[]): NeedCondition => ({
  ...UNNAMED,
  kind: "needs",
  text,
  short: text,
  people,
  ask: null,
  until: null,
});

/** A sentence as it goes on after a word. Every one of them starts with a plain word, never with a name. */
const lowered = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

const LATER = /^(?:only|available) (?=once|after|during)/;

/** A way behind "or", such as `or once you have lit the lamp` after another time. */
const orOf = (text: string) =>
  lowered(text)
    .replace(LATER, "")
    .replace(/^only /, "");

/**
 * Ways of which one is enough. A time behind a demand gets a sentence of its own, such as `Needs Strength 9. You don't
 * need that once you kill the Giant Creature.` It fits a gate as well as a person who gives something.
 */
function either(texts: readonly string[]): string {
  const isDemand = texts[0]?.startsWith("Needs ") === true;
  const isLater = (text: string, at: number) => isDemand && at > 0 && LATER.test(lowered(text));
  const joined = (some: readonly string[]) => some.map((text, at) => (at === 0 ? text : orOf(text)).replace(/\.$/, "")).join(", or "); // prettier-ignore
  const later = texts.filter(isLater);
  const now = `${joined(texts.filter((text, at) => !isLater(text, at)))}.`;
  return later.length === 0
    ? now
    : `${now} You don't need that ${joined([orOf(later[0]!), ...later.slice(1)])}.`;
}

/** Several sets of demands, one of which is enough, such as `Needs Speech 40 or Strength 12.` */
export function eitherOf(ways: readonly (readonly Condition[])[]): NeedCondition {
  const all = ways.flat();
  const askIn = (one: Condition) => (one.kind === "needs" ? one.ask : null);
  const having = ways.map((way) =>
    way.flatMap((one) => {
      const ask = askIn(one);
      return ask?.form === "has" || ask?.form === "plays" ? ask.words : [];
    }),
  );
  const isPlain = ways.every((way, at) => having[at]!.length === way.length);
  const words = unique(
    having.map((each) => each.join(" and ")),
    (each) => each,
  );
  const texts = unique(
    ways.map((way) => way.map(({ text }) => text).join(" ")),
    (each) => each,
  );
  // Behind "or", a skill keeps its capital, and a sentence doesn't. A quest reads as one there.
  const shortOf = (way: readonly Condition[], at: number) =>
    way
      .map((one, own) => {
        if (at === 0 || own > 0 || askIn(one) !== null) return one.short;
        return (one.kind === "quest" || one.kind === "later") && one.quests.length > 0
          ? `the quest${one.quests.length > 1 ? "s" : ""} ${listed(one.quests.map((name) => `"${name}"`), "and")}` // prettier-ignore
          : lowered(one.short);
      })
      .join(", ");
  const shorts = unique(ways.map(shortOf), (each) => each);
  return {
    kind: "needs",
    text: isPlain ? `Needs ${listed(words, "or")}.` : either(texts),
    short: shorts.join(", or "),
    items: all.flatMap(({ items }) => items),
    factions: all.flatMap(({ factions }) => factions),
    quests: all.flatMap(({ quests }) => quests),
    people: all.flatMap(({ people }) => people),
    ask: isPlain
      ? {
          form: all.length === 0 ? "has" : (askIn(all.at(-1)!)?.form ?? "has"),
          words: listed(words, "or"),
          isEither: words.length > 1 || all.some((one) => askIn(one)?.isEither === true),
        }
      : null,
    until: null,
  };
}
