// Finds pages by name and by what they say. A query compares each typed word once with every word that the site
// has, and then only looks up how well they fit. That takes a few milliseconds and needs no library.

import type { Look } from "./photos.ts";
import { isWeaponOf, sameWords } from "./searchlists.ts";

/** A name that leads to a part of a page. */
export type Other = [
  name: string,
  /** The id of the part, or nothing for the page itself. */
  part: string,
  place: string,
  /** The same as those of an `Entry`, for this part. */
  words?: string | undefined,
  text?: string | undefined,
  /** What gives a quest away and waits for a reader who asks for just that. */
  secret?: Secret | null | undefined,
  /** Its own icon, where it has another than its page. */
  icon?: number | null | undefined,
];
/**
 * An `outcome` of a quest is a result only for its whole name, with or without its small words. What went wrong in a quest, such as "Bo is dead", takes a
 * second word and one of its name, because whoever types "Bo" or "dead" alone doesn't ask for it.
 */
type Secret = "outcome" | "problem";
/** One page: its address or null while it has none, name, kind, icon, place and further names. */
export type Entry = [
  url: string | null,
  name: string,
  /** Where the kind stands in `kinds`. */
  kind: number,
  /** Where the icon stands in `icons`, or -1. */
  icon: number,
  /** Where to find it, in a few words. */
  place: string,
  others: Other[],
  /** Words with the same meaning, which `searchlists.ts` collects. */
  words?: string,
  /** The words of its own text, which count only when no name and no word of the same meaning fits. */
  text?: string,
  /**
   * How hard it is to get, from 0 for what a merchant always has. Of equal results the easiest comes first, and
   * `UNOBTAINABLE` after everything else. A page with exactly the name that a reader types never falls off the end.
   */
  effort?: number,
  /** The words of a book, for a reader who remembers a passage. */
  read?: string,
];
/** The effort for what nobody can get. */
export const UNOBTAINABLE = -1;
/** What search.json holds. People, creatures and quests become entries with kinds of their own. */
export interface SearchIndex {
  kinds: string[];
  icons: Look[];
  entries: Entry[];
}
export interface Result {
  url: string | null;
  name: string;
  kind: string;
  icon: Look | null;
  place: string;
  isObtainable: boolean;
}

/** What stands below the name of a result. */
export const lineOf = ({ kind, place, isObtainable }: Result): string =>
  isObtainable ? [kind, place].filter(Boolean).join(", ") : `${kind}. ${place}`;

/** The kinds of pages by their address, each with the heading of its results. */
const SECTIONS: readonly [start: string, title: string][] = [
  ["/quests/", "Quests"],
  ["/people/", "People"],
  ["/creatures/", "Creatures"],
  ["/places/", "Places"],
  ["/items/kinds/", "Lists"],
  ["/items/", "Items"],
  ["/spells/", "Spells"],
  ["/factions/", "Factions"],
  ["/achievements/", "Achievements"],
  ["/character", "Character"],
  ["/game-mechanics", "Game Mechanics"],
];
/**
 * Many results by the kind of their pages. The kind with the best result comes first, and each keeps its order. What
 * nobody can get or get to stands apart from the rest of its kind.
 */
export const grouped = (results: readonly Result[]): { title: string; results: Result[] }[] =>
  [...Map.groupBy(results, ({ url, kind, isObtainable }) => !isObtainable ? "Not available in this version" : url === null ? `${kind}s` : (SECTIONS.find(([start]) => url.startsWith(start))?.[1] ?? "Lists"))] // prettier-ignore
    .map(([title, own]) => ({ title, results: own }));

/** A name with its words, each by its number in the vocabulary. */
interface Name {
  entry: Entry;
  text: string;
  part: string;
  place: string;
  words: number[];
  /** All words without spaces, for "steelwing" and "restore healthpotion". */
  joined: string;
  meant: number[];
  /** What the page is, such as "Quest". */
  kind: number[];
  told: number[];
  /** The words of its place, which count beside another word that fits, as in "Ishgana inn". */
  around: number[];
  secret: Secret | undefined;
  icon: number;
}

/** Small letters without accents and apostrophes, split into words. */
export const wordsOf = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f'\u2019]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Words that a reader leaves out or mixes up without meaning anything by it. */
export const small: ReadonlySet<string> = new Set(["of", "the", "a", "an", "to", "in", "on", "at", "from", "and", "for", "as", "with"]); // prettier-ignore
/** What a reader writes around the word that counts, as in "how do I heal". A name can hold them too. */
export const asking: ReadonlySet<string> = new Set(["how", "where", "what", "which", "who", "when", "why", "is", "are", "do", "does", "can", "i", "my", "me", "find", "get", "near", "there", "any", "some", "all", "best", "better", "good", "fast", "list", "too", "something"]); // prettier-ignore
/** Words that stand in every text. Nobody looks for what a page says by one of them. */
export const common: ReadonlySet<string> = new Set("about again also and are back because but don each else even every from has have here how into isn its more most not one only other out over than that the their them then there they this too two until was what when who will with you your yourself".split(" ")); // prettier-ignore
/** A word with the same meaning is worth less than a whole name, and more than a part of one. */
const MEANT = 0.98;
/**
 * The words of a question about lore are the names of whoever answers it. Whoever types such a name wants that person or
 * place, so the question comes after everything that has the name itself, also after a step of a quest.
 */
const ASKED_OF = 0.88;
/** So much is a word of the text worth. */
const TOLD = 0.6;
/** The least that a word has to fit to count without the rest of a name. */
const FITS = 0.65;
/** Whoever types a word from the name of a quest more likely means the quest than a thing that shares the word. */
const QUEST = 0.06;
/** What a name is worth beside a text when the query holds it as a whole, such as "Kimashi" in "kill kimashi". */
const HELD = 0.9;
/** Where something is, beside a word for what it is. Its own name is worth more. */
const AROUND = 0.95;
/** When not all words fit, a name is worth more than a word of the same meaning. */
const PART = 0.7;

/** A word as it was typed, as one of its kind and as the game says it, each with its worth. */
function readings(word: string): [reading: string, worth: number][] {
  const own = [word];
  if (word.length > 3 && /[^s]s$/.test(word)) own.push(word.slice(0, -1));
  if (/(?:ch|sh|ss|x|z)es$/.test(word)) own.push(word.slice(0, -2));
  return [
    // The word as it stands comes first.
    ...own.map((each, at): [string, number] => [each, at === 0 ? 1 : 0.99]),
    ...own.flatMap((each): [string, number][] => {
      const same = sameWords.get(each);
      return same === undefined ? [] : [[same, MEANT]];
    }),
  ];
}

/** So many results show at first. */
export const FEW = 8;
/** So many versions of an item stand as results of their own below it. Arms and rings can have many more. */
const VERSIONS = 3;

/** So many words are a sentence that a reader remembers from a book, and no name. */
const SENTENCE = 4;

/** How many typos a word of this length may have. */
const allowed = (length: number) => (length < 4 ? 0 : length < 8 ? 1 : 2);

/**
 * The number of typos between two words: a letter too many, missing, wrong or swapped with its
 * neighbour. With `open` the second word may go on, because the reader is still typing. Returns
 * `limit + 1` as soon as there are more than `limit`.
 */
function typos(a: string, b: string, limit: number, open = false): number {
  if (!open && Math.abs(a.length - b.length) > limit) return limit + 1;
  if (a.length - b.length > limit) return limit + 1;
  const end = Math.min(b.length, a.length + limit);
  let before: number[] = [];
  let last = Array.from({ length: end + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let least = i;
    for (let j = 1; j <= end; j++) {
      const same = a[i - 1] === b[j - 1];
      let cost = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + Number(!same));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        cost = Math.min(cost, before[j - 2]! + 1);
      row.push(cost);
      least = Math.min(least, cost);
    }
    if (least > limit) return limit + 1;
    [before, last] = [last, row];
  }
  return open ? Math.min(...last) : (last[b.length] ?? limit + 1);
}

/** What a word is worth that has only an "s" more, such as "Bo's" for "bo". */
const OWNED = 0.98;
/** How well a typed word fits a word of a name as it is, from 0 to 1. "bow" also finds the bows, such as "shortbow". */
function fit(typed: string, word: string): number {
  if (typed === word) return 1;
  // Such as "beacon" for "Beacon's", which stands here without its apostrophe.
  if (word === `${typed}s`) return OWNED;
  if (word.startsWith(typed)) return 0.8 + 0.15 * (typed.length / word.length);
  return isWeaponOf(typed, word) ? 0.94 : 0;
}
/** Any other part of a word counts only when nothing else fits. Three letters stand in too many, such as "orc" in "torch". */
const fitInside = (typed: string, word: string) => fit(typed, word) || (typed.length > 3 && word.includes(typed) ? 0.5 : 0); // prettier-ignore
/** The same for a whole word with typos. */
function fitWhole(typed: string, word: string): number {
  const limit = allowed(typed.length);
  const found = limit === 0 ? 1 : typos(typed, word, limit);
  return found <= limit ? 0.85 - 0.15 * found : 0;
}
/** The same for a word that may go on. */
function fitLoosely(typed: string, word: string): number {
  const limit = allowed(typed.length);
  const whole = fitWhole(typed, word);
  if (whole > 0) return whole;
  // The start of a longer word with a typo fits too much, such as "crash" the one of "crushing".
  if (typed.length < 6) return 0;
  const begun = typos(typed, word, limit, true);
  return begun <= limit ? 0.65 - 0.15 * begun : 0;
}

/** A typed word, with how well it fits each word of the site. */
interface Typed {
  word: string;
  fits: Float64Array;
}
const bestOf = (fits: Float64Array, words: readonly number[]) => {
  let best = 0;
  for (const word of words) if (fits[word]! > best) best = fits[word]!;
  return best;
};

/** How well the whole query fits a name, or 0. Every typed word has to fit one of the name. */
function score(
  typed: readonly Typed[],
  { words, part, entry }: Name,
  isSmall: (word: number) => boolean,
) {
  let sum = 0;
  let counted = 0;
  let isBegun = false;
  const used = new Set<number>();
  for (const { word, fits } of typed) {
    let [best, at] = [0, -1];
    for (const [index, own] of words.entries())
      if (fits[own]! > best && !used.has(index)) [best, at] = [fits[own]!, index];
    const counts = !small.has(word);
    if (counts && best === 0) return 0;
    used.add(at);
    // "Bo's Hat" is a hat, so it doesn't begin with what "bo" means.
    if (at === 0 && best !== OWNED) isBegun = true;
    if (counts) sum += best;
    counted += Number(counts);
  }
  if (sum === 0) return 0;
  const isWhole = words.every((word, index) => used.has(index) || isSmall(word));
  // A name with nothing left over is what the reader means, and the first word counts most. How long the rest is says
  // nothing, or the potion with the longest name would come last.
  // Whoever or whatever has a page comes before the part of another one that tells of it.
  const isPart = part !== "" || entry[0]?.includes("#") === true;
  // Several words of one name are hardly there by chance, so it comes before a name with one of them in a place with the other.
  const left = counted > 1 ? 0.03 : 0.06;
  const lack = isWhole ? (isPart ? 0.01 : 0) : isPart ? left + 0.04 : left;
  return sum / counted - lack + (isBegun ? 0.03 : 0);
}

/** The reader may have run words together or split one. */
function together(joined: string, name: string, limit: number): number {
  if (joined.length < 5) return 0;
  const whole = typos(joined, name, limit);
  if (whole <= limit) return 0.95 - 0.1 * whole;
  if (name.startsWith(joined)) return 0.75;
  // As in `fitLoosely`, the start of a longer name with a typo fits too much for a short word.
  if (joined.length < 6) return 0;
  const begun = typos(joined, name, limit, true);
  return begun <= limit ? 0.6 - 0.1 * begun : 0;
}

const isLast = ({ entry }: Name): boolean => entry[8] === UNOBTAINABLE;
const isLore = ({ entry }: Name): boolean => entry[0]?.startsWith("/lore/") === true;
const isQuest = ({ entry }: Name): boolean => entry[0]?.startsWith("/quests/") === true;

/** Prepares an index once for all queries of a visit. */
export function searcher({ kinds, icons, entries }: SearchIndex) {
  const vocabulary = new Map<string, number>();
  const numbersOf = (text: string) =>
    wordsOf(text).map((word) => {
      const known = vocabulary.get(word);
      if (known !== undefined) return known;
      vocabulary.set(word, vocabulary.size);
      return vocabulary.size - 1;
    });
  const named = (
    entry: Entry,
    [text, part, place, words = "", told = "", secret, icon]: Other,
  ): Name => ({
    entry,
    text,
    part,
    place,
    words: numbersOf(text),
    joined: wordsOf(text).join(""),
    meant: numbersOf(words),
    kind: part === "" ? numbersOf(kinds[entry[2]] ?? "") : [],
    told: numbersOf(told),
    around: entry[8] === UNOBTAINABLE ? [] : numbersOf(place),
    // The file holds null for what is missing.
    secret: secret ?? undefined,
    icon: icon ?? entry[3],
  });
  const names = entries.flatMap((entry) => [
    named(entry, [entry[1], "", entry[4], entry[6], entry[7]]),
    ...entry[5].map((other) => named(entry, other)),
  ]);
  const books = names
    .filter(({ entry, part, text }) => entry[9] !== undefined && part === "" && text === entry[1])
    .map((name) => ({ name, read: new Set(wordsOf(name.entry[9]!)) }));
  /** The books that hold every word, the shortest one first. The last word can go on, because the reader may still type. */
  const passages = (all: readonly string[]) => {
    const said = all.filter((word, at) => word.length > 2 && (at === all.length - 1 || !common.has(word)) && !small.has(word) && !asking.has(word)); // prettier-ignore
    if (said.length < 2) return { isSentence: false, found: [] };
    const last = said.at(-1)!;
    const isIn = (read: ReadonlySet<string>) =>
      said.slice(0, -1).every((word) => read.has(word)) &&
      (read.has(last) || common.has(last) || (last.length > 3 && [...read].some((word) => word.startsWith(last)))); // prettier-ignore
    return {
      isSentence: said.length >= SENTENCE,
      found: books.filter(({ read }) => isIn(read)).sort((a, b) => a.read.size - b.read.size).map(({ name }) => name), // prettier-ignore
    };
  };
  /** Those that a part of a query may find. */
  const open = names.filter(({ secret }) => secret === undefined);
  const outcomes = names.filter(({ secret }) => secret === "outcome");
  const words = [...vocabulary.keys()];
  const smallOnes = new Set([...small].flatMap((word) => vocabulary.get(word) ?? []));
  const isSmall = (word: number) => smallOnes.has(word);

  const compare = (typed: string, how: typeof fit): Typed => {
    const all = readings(typed);
    const fits = new Float64Array(words.length);
    for (const [at, word] of words.entries())
      for (const [each, worth] of all) fits[at] = Math.max(fits[at]!, worth * how(each, word));
    return { word: typed, fits };
  };
  /** How well a word fits those that mean the same as a page. "sell" is no typo of "spell". */
  const meantBy = ({ word, fits }: Typed, { meant }: Name, isLoose: boolean) => {
    const best = isLoose && word.length < 6 ? 0 : bestOf(fits, meant);
    // Fewer than three letters count only as a whole word, such as "xp".
    return best < (word.length < 3 ? 1 : FITS) ? 0 : best;
  };
  /** How well a word fits one of the text. The start of a short one could be anything. */
  const toldBy = ({ word, fits }: Typed, { told }: Name) => {
    const best = bestOf(fits, told);
    return best >= 0.99 || (best > FITS && word.length > 3) ? best : 0;
  };

  return (query: string, most = FEW): Result[] => {
    const all = wordsOf(query);
    if (all.length === 0) return [];
    const strict = all.map((word) => compare(word, fit));
    const isKnown = all.map((word) => readings(word).some(([each]) => vocabulary.has(each)));
    const isAsked = all.map((word) => !asking.has(word));
    // Each page once, by the name that fits best. The name of the page itself wins a tie.
    const found = new Map<Entry, { name: Name; value: number }>();
    const add = (name: Name, value: number) => {
      const before = found.get(name.entry);
      // A quest whose own name fits stands for all of its steps.
      if (before && isQuest(name) && before.name.part === "" && name.part !== "") return;
      if (value > (before?.value ?? 0)) found.set(name.entry, { name, value });
    };
    const asks = isAsked.includes(true) && isAsked.includes(false);
    /** Whatever fits every word that counts. */
    const whole = (typed: readonly Typed[], isLoose: boolean, withText: boolean) => {
      const asked = asks ? typed.filter((_, at) => isAsked[at]) : typed;
      const counted = asked.filter(({ word }) => !small.has(word));
      const joined = all.join("");
      const limit = isLoose ? allowed(joined.length) : 0;
      for (const name of names) {
        if (name.secret === "outcome") continue;
        // One word has to stand in its name, or "quests Westford" would tell who can die in a quest there.
        const isNamed = () => counted.some(({ fits }) => bestOf(fits, name.words) >= FITS);
        if (name.secret === "problem" && (counted.length < 2 || !isNamed())) continue;
        if (!withText) {
          const fits = score(typed, name, isSmall);
          const own = fits > 0 && isQuest(name) && name.part === "" ? fits + QUEST : fits;
          add(name, own < 0.8 ? Math.max(own, together(joined, name.joined, limit)) : own);
          // The query as it stands is worth more, because a name can begin with "Where".
          if (asks) add(name, MEANT * score(asked, name, isSmall));
        }
        // The name can help the words that mean the same, and both can help the text.
        let sum = 0;
        let isMeant = false;
        let isKind = false;
        let isOnlyAround = true;
        for (const typed of counted) {
          const own = meantBy(typed, name, isLoose);
          const told = withText ? TOLD * toldBy(typed, name) : 0;
          const best = bestOf(typed.fits, name.words);
          const said = Math.max(own, told, best < FITS ? 0 : best);
          const around = counted.length > 1 ? AROUND * bestOf(typed.fits, name.around) : 0;
          const value = Math.max(said, around < FITS ? 0 : around);
          if (said > 0) isOnlyAround = false;
          // "caravan quest" is the quest and not the place. One such word can help the others, and alone it says nothing.
          if (value === 0 && !isKind && counted.length > 1 && bestOf(typed.fits, name.kind) === 1) {
            isKind = isMeant = true;
            isOnlyAround = false;
            sum += FITS;
            continue;
          }
          if (value === 0) {
            sum = 0;
            break;
          }
          isMeant ||= value > best || value === own;
          sum += value;
        }
        if (sum > 0 && isMeant && !isOnlyAround)
          add(name, ((isLore(name) ? ASKED_OF : MEANT) * sum) / counted.length);
      }
    };
    /** The pages whose whole name the reader has typed, whatever the other words are. */
    const held = () => {
      for (const name of open) {
        if (name.part !== "" || name.joined.length < 3) continue;
        const own = name.words.filter((word) => !isSmall(word));
        if (own.length > 0 && own.every((word) => strict.some(({ fits }) => fits[word] === 1)))
          add(name, HELD);
      }
    };
    /** Whatever fits some of the words. A rare one says more than one that stands everywhere. */
    const partly = (typed: readonly Typed[]) => {
      // The reader may still type the last word. The others stand for themselves, and "steam" is no beginning there.
      const counted = all.flatMap((word, at): (Typed & { isLoose: boolean })[] => {
        if (!isAsked[at] || small.has(word)) return [];
        const isLoose = !isKnown[at];
        if (at === all.length - 1) return [{ ...typed[at]!, isLoose }];
        return [{ ...compare(word, isLoose ? fitWhole : (own, other) => Number(own === other)), isLoose }]; // prettier-ignore
      });
      if (counted.length < 2) return;
      const values = counted.map((one) =>
        open.map((name) => {
          const { isLoose } = one;
          // A short word that nothing on the site has is no typo here, such as "beat" for "meat".
          if (isLoose && one.word.length < 5) return 0;
          const best = bestOf(one.fits, name.words);
          return Math.max(best < FITS ? 0 : best, PART * meantBy(one, name, isLoose), TOLD * toldBy(one, name)); // prettier-ignore
        }),
      );
      /** A single word of a text says little about a page. */
      const isEnough = (name: Name, at: number) =>
        counted.some(
          (one) => bestOf(one.fits, name.words) >= FITS || meantBy(one, name, false) > 0,
        ) || values.filter((own) => own[at]! > 0).length > 1;
      const weights = values.map((own) => Math.log(1 + open.length / own.filter(Boolean).length));
      const sums = open.map((name, at) =>
        isEnough(name, at)
          ? values.reduce((sum, own, word) => sum + (own[at] ? own[at] * weights[word]! : 0), 0)
          : 0,
      );
      const top = Math.max(...sums);
      for (const [at, name] of open.entries()) if (sums[at]! > 0.6 * top) add(name, sums[at]!);
    };

    // Whoever knows the name of an outcome knows the outcome.
    // "salty snack" is "A Salty Snack", but "fire" alone doesn't ask for "The Fire".
    const bare = (words: readonly string[]) => words.filter((word) => !small.has(word));
    for (const name of outcomes) {
      const own = wordsOf(name.text);
      const isSame = (a: readonly string[], b: readonly string[]) => a.join(" ") === b.join(" ");
      if (isSame(own, all) || (bare(own).length > 1 && isSame(bare(own), bare(all)))) add(name, 1);
    }
    whole(strict, false, false);
    if (found.size === 0) {
      whole(strict, false, true);
      if (found.size > 0) held();
    }
    let typed = strict;
    if (found.size === 0 && isKnown.includes(false)) {
      // A word that the site knows is no typo of another one.
      typed = strict.map((one, at) =>
        isKnown[at]
          ? one
          : compare(one.word, (word, own) => fit(word, own) || fitLoosely(word, own)),
      );
      whole(typed, true, false);
    }
    const { isSentence, found: remembered } = passages(all);
    const isRemembered = found.size === 0 && isSentence && remembered.length > 0;
    if (found.size === 0) partly(typed);
    if (found.size === 0) whole(all.map((word) => compare(word, fitInside)), false, false); // prettier-ignore
    const best = [...found.values()]
      .sort(
        (a, b) =>
          b.value - a.value ||
          Number(!a.name.entry[0]) - Number(!b.name.entry[0]) ||
          (a.name.entry[8] ?? 0) - (b.name.entry[8] ?? 0) ||
          Number(!a.name.place) - Number(!b.name.place) ||
          a.name.text.length - b.name.text.length ||
          a.name.text.localeCompare(b.name.text, "en"),
      )
      .map(({ name }) => name);
    const others = remembered.filter(({ entry }) => !found.has(entry));
    if (isRemembered) best.unshift(...others);
    else best.push(...others);
    best.sort((a, b) => Number(isLast(a)) - Number(isLast(b)));
    // A guide can ask for one version of a potion, and the place of the item itself is that of another.
    const [first] = best;
    const versions = first?.part === "" && first.entry[0]?.startsWith("/items/") ? first.entry[5].filter(([, part]) => part !== "") : []; // prettier-ignore
    if (versions.length > 0 && versions.length <= VERSIONS)
      best.splice(
        1,
        0,
        ...names.filter(({ entry, part }) => entry === first!.entry && part !== ""),
      );
    /** An ending of a quest can be an achievement with an entry of its own. */
    const seen = new Set<string>();
    const typedName = all.join("");
    const asIs = new Set(best.filter(({ part, joined }) => part === "" && joined === typedName).map(({ entry }) => entry[0])); // prettier-ignore
    const results = best
      .map(({ entry, text, part, place, icon }) => ({
        url: entry[0] && part ? `${entry[0].replace(/#.*$/, "")}#${part}` : entry[0],
        name: text,
        kind: kinds[entry[2]] ?? "",
        icon: icons[icon] ?? null,
        place,
        isObtainable: entry[8] !== UNOBTAINABLE,
      }))
      .filter(({ url, name }) => !seen.has(`${url} ${name}`) && seen.add(`${url} ${name}`));
    const late = results.slice(most).filter(({ url }) => asIs.has(url));
    return [...results.slice(0, Math.max(0, most - late.length)), ...late].slice(0, most);
  };
}
