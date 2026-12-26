// Finds pages by name. The names are short and few, so every query compares all of them. That takes a
// few milliseconds and needs no library.

import type { Look } from "./photos.ts";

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
  /** Names that lead to a part of the page, with the part and the place. */
  others: [name: string, part: string, place: string][],
];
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
}

interface Name {
  entry: Entry;
  text: string;
  part: string;
  place: string;
  words: string[];
  /** All words without spaces, for "steelwing" and "restore healthpotion". */
  joined: string;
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
const small = new Set(["of", "the", "a", "an", "to", "in", "on", "and", "for"]);
/** What players say for a word of the game. */
const meant: ReadonlyMap<string, string> = new Map([
  ["tablet", "slate"],
  ["staff", "stave"],
  ["wand", "stave"],
  ["gold", "diyuul"],
  ["coin", "diyuul"],
  ["money", "diyuul"],
  ["trader", "merchant"],
  ["vendor", "merchant"],
  ["standing", "reputation"],
  ["sneak", "stealth"],
]);
/** A word as it was typed and as the game says it. */
const readings = (word: string): string[] => {
  const own = meant.get(word) ?? meant.get(word.replace(/s$/, ""));
  return own ? [word, own] : [word];
};

/** How many typos a word of this length may have. */
const allowed = (length: number) => (length < 4 ? 0 : length < 8 ? 1 : 2);

/**
 * The number of typos between two words: a letter too many, missing, wrong or swapped with its
 * neighbour. With `open` the second word may go on, because the reader is still typing. Returns
 * `limit + 1` as soon as there are more than `limit`.
 */
export function typos(a: string, b: string, limit: number, open = false): number {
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

/** How well a typed word fits a word of a name, from 0 to 1. */
function fit(typed: string, word: string): number {
  if (typed === word) return 1;
  if (word.startsWith(typed)) return 0.8 + 0.15 * (typed.length / word.length);
  // "bow" also finds "shortbow".
  if (typed.length > 2 && word.includes(typed)) return 0.55;
  const limit = allowed(typed.length);
  if (limit === 0) return 0;
  const whole = typos(typed, word, limit);
  if (whole <= limit) return 0.85 - 0.15 * whole;
  const begun = typos(typed, word, limit, true);
  return begun <= limit ? 0.65 - 0.15 * begun : 0;
}

/** How well the whole query fits a name, or 0. Every typed word has to fit one of the name. */
function score(typed: string[], joined: string, name: Name): number {
  let sum = 0;
  const used = new Set<number>();
  for (const word of typed) {
    let [best, at] = [0, -1];
    for (const [index, candidate] of name.words.entries()) {
      if (used.has(index)) continue;
      const value = Math.max(...readings(word).map((each) => fit(each, candidate)));
      if (value > best) [best, at] = [value, index];
    }
    if (best === 0 && !small.has(word)) {
      sum = 0;
      break;
    }
    used.add(at);
    sum += small.has(word) ? 0 : best;
  }
  const counted = typed.filter((word) => !small.has(word)).length;
  let value = 0;
  if (sum > 0 && counted > 0) {
    const left = name.words.filter((word, index) => !used.has(index) && !small.has(word)).length;
    // A name with nothing left over is what the reader means, and the first word counts most.
    value = sum / counted - Math.min(0.24, left * 0.06) + (used.has(0) ? 0.03 : 0);
  }
  // The reader may have run words together or split one.
  if (joined.length >= 5 && value < 0.8) {
    const limit = allowed(joined.length);
    const whole = typos(joined, name.joined, limit);
    if (whole <= limit) value = Math.max(value, 0.95 - 0.1 * whole);
    else if (name.joined.startsWith(joined)) value = Math.max(value, 0.75);
    else {
      const begun = typos(joined, name.joined, limit, true);
      if (begun <= limit) value = Math.max(value, 0.6 - 0.1 * begun);
    }
  }
  return value;
}

/** Prepares an index once for all queries of a visit. */
export function searcher({ kinds, icons, entries }: SearchIndex) {
  const prepared = (entry: Entry, text: string, part: string, place: string): Name => {
    const words = wordsOf(text);
    return { entry, text, part, place, words, joined: words.join("") };
  };
  const names = entries.flatMap((entry) => [
    prepared(entry, entry[1], "", entry[4]),
    ...entry[5].map(([text, part, place]) => prepared(entry, text, part && `#${part}`, place)),
  ]);
  return (query: string, most = 8): Result[] => {
    const typed = wordsOf(query);
    if (typed.length === 0) return [];
    const joined = typed.join("");
    // Each page once, by the name that fits best. The name of the page itself wins a tie.
    const found = new Map<Entry, { name: Name; value: number }>();
    for (const name of names) {
      const value = score(typed, joined, name);
      if (value > (found.get(name.entry)?.value ?? 0)) found.set(name.entry, { name, value });
    }
    return [...found.values()]
      .sort(
        (a, b) =>
          b.value - a.value ||
          Number(!a.name.entry[0]) - Number(!b.name.entry[0]) ||
          Number(!a.name.place) - Number(!b.name.place) ||
          a.name.text.length - b.name.text.length ||
          a.name.text.localeCompare(b.name.text, "en"),
      )
      .slice(0, most)
      .map(({ name: { entry, text, part, place } }) => ({
        url: entry[0] === null ? null : entry[0] + part,
        name: text,
        kind: kinds[entry[2]] ?? "",
        icon: icons[entry[3]] ?? null,
        place,
      }));
  };
}
