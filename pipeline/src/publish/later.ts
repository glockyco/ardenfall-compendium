import type { Wording } from "./wording.ts";

// When someone says what a quest changes. A talk is told in texts such as `If you're a Dwarf`, and what such a
// condition asks of a quest gets its words only once a page shows it. Until then it travels in the text as JSON.

/** What a quest has to be like, or a part of a condition that has its words already. */
export type Later =
  | { readonly text: string }
  /** `is` tells whether it has to be in this state or in any other. */
  | { readonly quest: string; readonly state: string; readonly is: boolean }
  /** Something that the quest remembers, such as `FreedGoose` or `FeathersFound is 3`. */
  | { readonly quest: string; readonly deed: string; readonly is: boolean }
  | { readonly all: readonly Later[] }
  | { readonly any: readonly Later[] };

const MARK = "\u27e6";
export const isMarked = (text: string): boolean => text.startsWith(MARK);
export const marked = (later: Later): string => `${MARK}${JSON.stringify(later)}`;
const read = (text: string): Later => isMarked(text) ? (JSON.parse(text.slice(MARK.length)) as Later) : { text }; // prettier-ignore

/** Several conditions as one, of which at least one asks for a quest. */
export const joinedLater = (texts: readonly string[], last: "and" | "or"): string => marked(last === "and" ? { all: texts.map(read) } : { any: texts.map(read) }); // prettier-ignore

type Leaf = Exclude<Later, { all: unknown } | { any: unknown }>;
function leavesOf(later: Later): Leaf[] {
  if ("all" in later) return later.all.flatMap(leavesOf);
  return "any" in later ? later.any.flatMap(leavesOf) : [later];
}
/** The quests that it needs to have gone on, the first one first. */
export const questsIn = (text: string): string[] => [...new Set(leavesOf(read(text)).flatMap((leaf) => ("quest" in leaf && isSaid(leaf) ? leaf.quest : [])))]; // prettier-ignore
/** Whether a reader would get the same words for both, whatever else the game asks for. */
export const isSameLater = (one: string, other: string): boolean => one === other || (isMarked(one) && isMarked(other) && JSON.stringify(saidIn(read(one))) === JSON.stringify(saidIn(read(other)))); // prettier-ignore
const saidIn = (later: Later): string[] => leavesOf(later).filter((leaf) => "text" in leaf || isSaid(leaf)).map((leaf) => JSON.stringify(leaf)).sort(); // prettier-ignore
/** What it takes besides quests. Null when that is nothing. */
export const besidesQuests = (text: string): string | null => leavesOf(read(text)).flatMap((leaf) => ("text" in leaf ? leaf.text : [])).join(" and ") || null; // prettier-ignore

/** Whether it can ever hold. The rest of several branches can ask for a deed that an earlier one has used up. */
export const isPossible = (text: string): boolean => waysOf(read(text)).length > 0;
/** Every set of leaves that is enough, without those that contradict themselves. */
function waysOf(later: Later): Leaf[][] {
  if ("any" in later) return later.any.flatMap(waysOf);
  if (!("all" in later)) return [[later]];
  return later.all
    .reduce<Leaf[][]>(
      (ways, part) => ways.flatMap((way) => waysOf(part).map((more) => [...way, ...more])),
      [[]],
    ) // prettier-ignore
    .filter((way) => !way.some((one) => way.some((other) => contradicts(one, other))));
}
function contradicts(one: Leaf, other: Leaf): boolean {
  if ("text" in one || "text" in other || one.quest !== other.quest) return false;
  if ("deed" in one) return "deed" in other && one.deed === other.deed && one.is !== other.is;
  if (!("state" in other)) return false;
  return one.state === other.state ? one.is !== other.is : one.is && other.is;
}

/** What a reader calls each state of a quest. */
const STATES: Readonly<Record<string, (quest: string) => string>> = {
  started: (quest) => `While you're on ${quest}`,
  completed: (quest) => `After you complete ${quest}`,
  succeeded: (quest) => `After you complete ${quest}`,
  failed: (quest) => `If you fail ${quest}`,
};
const begun = (quest: string) => `After you start ${quest}`;

const lowered = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const listed = (words: readonly string[], last: "and" | "or"): string => words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} ${last} ${words.at(-1)}`; // prettier-ignore
const HAVE = "you have ";
const IF = "If ";

/**
 * The words below the heading of a quest, such as `After you complete the quest, if you have freed the goose`. What a
 * quest asks not to have happened yet is left out, because the other answers say when it has.
 */
export function whenLater(text: string, heading: string, wording: Wording): string {
  const later = read(text);
  const quests = questsIn(text);
  const isOne = quests.length === 1 && quests[0] === heading;
  const called = (quest: string) => (isOne ? "the quest" : `"${quest}"`);

  /** The leaves of one list, with those of one kind in one clause. */
  const clauses = (leaves: readonly Leaf[], last: "and" | "or"): string[] => {
    const states = Map.groupBy(leaves.filter((leaf) => "state" in leaf).filter(isSaid), ({ state, is }) => (is ? STATES[state]! : begun)); // prettier-ignore
    const deeds = Map.groupBy(leaves.filter((leaf) => "deed" in leaf).filter(isSaid), ({ quest }) => quest); // prettier-ignore
    return [
      ...[...states].map(([words, own]) => words(listed([...new Set(own.map(({ quest }) => called(quest)))], last))), // prettier-ignore
      ...[...deeds].map(([quest, own]) => {
        const words = wording.deeds(quest, own.map(({ deed }) => deed), last); // prettier-ignore
        const [first = "", ...rest] = [...words].sort((a, b) => Number(b.startsWith(HAVE)) - Number(a.startsWith(HAVE))); // prettier-ignore
        const short = rest.map((one) => first.startsWith(HAVE) && one.startsWith(HAVE) ? one.slice(HAVE.length) : one); // prettier-ignore
        return `If ${listed([first, ...short], last)}${isOne ? "" : ` in the quest "${quest}"`}`;
      }),
      ...leaves.flatMap((leaf) => ("text" in leaf ? leaf.text : [])),
    ];
  };
  const tell = (one: Later): string => {
    if (!("all" in one) && !("any" in one)) return clauses([one], "and")[0] ?? "";
    const [parts, last] = "all" in one ? [one.all.flatMap((part) => ("all" in part ? part.all : [part])), "and" as const] : [one.any.flatMap((part) => ("any" in part ? part.any : [part])), "or" as const]; // prettier-ignore
    const isLeaf = (part: Later): part is Leaf => !("all" in part) && !("any" in part);
    const inner = parts.filter((part) => !isLeaf(part)).map(tell).filter(Boolean); // prettier-ignore
    const own = clauses(parts.filter(isLeaf), last);
    const words = [...new Set(last === "and" ? [...inner, ...own] : [...own, ...inner])];
    const ifs = words.filter((one) => one.startsWith(IF));
    const at = words.findIndex((one) => one.startsWith(IF));
    const [first = "", ...rest] = words.flatMap((one, place) => !one.startsWith(IF) ? [one] : place === at ? [`${IF}${listed(ifs.map((each) => each.slice(IF.length)), last)}`] : []); // prettier-ignore
    const further = rest.map(lowered);
    return last === "or" ? listed([first, ...further], "or") : [first, ...further].join(", ");
  };
  return tell(later);
}
/** Whether it has words for a reader. What has not happened yet needs none, except that a quest hasn't begun. */
const isSaid = (leaf: Exclude<Leaf, { text: string }>): boolean => "deed" in leaf ? leaf.is : leaf.is ? leaf.state in STATES : leaf.state === "unstarted"; // prettier-ignore
