/** What a sentence rests on, as the comment behind it says. */
interface Fact {
  /** The line of the file, from 1. */
  readonly line: number;
  /** Where to look, such as `talk 7755 #1`. Null when the build can't look it up. */
  readonly where: string | null;
  /** What stands there, such as `Aim 30`. For others, the letter and the words of the comment. */
  readonly value: string;
}

/** Text up to a comment, with everything that it rests on. */
export interface Passage {
  readonly text: string;
  /** The words in front that set it apart, such as "No way back". */
  readonly mark: string | null;
  readonly facts: readonly Fact[];
}

/** A point of a list with those below it. */
export interface GuideItem {
  readonly line: number;
  readonly title: string | null;
  readonly isNumbered: boolean;
  readonly isOptional: boolean;
  /** The names of the endings that need it, from `<!-- for: ... -->`. Null when the text doesn't say. */
  readonly endings: readonly string[] | null;
  /** The page whose picture it shows, such as `places/westford`, or `none`. Null when the site chooses. */
  readonly picture: string | null;
  /** The page whose spot the map shows, such as `people/old-ada`. Null when the text or the title says it. */
  readonly at: string | null;
  /** Its own address on the page, from `<!-- id: ... -->`. */
  readonly id: string | null;
  /** What the picture shows, for readers who can't see it. */
  readonly alt: string | null;
  /** A way that is hard to find, as spots on the map. */
  readonly path: readonly { readonly x: number; readonly y: number }[];
  /** The addresses of the items that a player gets there. Their pages show it. */
  readonly gets: readonly string[];
  /** The key by which the game gives the achievement that the point tells of. */
  readonly key: string | null;
  /** The pages and the parts that explain it, such as `quests/lost-goose#home`. */
  readonly explained: readonly string[];
  /** Whether it gives away how a quest can end. */
  readonly isSecret: boolean;
  /** Whether it stays closed below the others, because only some readers need it. */
  readonly isFolded: boolean;
  /** Whether it is something to say or do that ends the quest for good, or an achievement that can become impossible. */
  readonly losesQuest: boolean;
  /** Whether it tells of a bug of the game. */
  readonly isBug: boolean;
  /** What the title rests on when it says something by itself. */
  readonly facts: readonly Fact[];
  readonly passages: readonly Passage[];
  readonly items: readonly GuideItem[];
}

/** A part of the guide: sentences, then a list, then sentences below it. */
export interface GuideBlock {
  readonly title: string;
  readonly passages: readonly Passage[];
  readonly items: readonly GuideItem[];
  readonly after: readonly Passage[];
}

/** The written text about one quest. */
export interface Guide {
  readonly name: string;
  /** The picture at the top of the page, such as `places/westford`. Null when the site chooses. */
  readonly banner: string | null;
  readonly intro: readonly Passage[];
  /** The list below the first sentences, such as what the page of a place keeps closed. */
  readonly points: readonly GuideItem[];
  /** What a player wants to know before the quest: who starts it, what it takes. */
  readonly glance: GuideBlock | null;
  readonly endings: GuideBlock | null;
  /** A list of things that is no walkthrough, such as that of all achievements. Its heading says of what. */
  readonly list: GuideBlock | null;
  readonly rewards: GuideBlock | null;
  readonly changes: GuideBlock | null;
  readonly way: GuideBlock;
  readonly problems: GuideBlock | null;
  /** One line for each page about what it has to do with the quest. */
  readonly roles: GuideBlock | null;
  /** The page of each name that several pages have, such as `Mirk` and `people/mirk`. */
  readonly names: ReadonlyMap<string, string>;
}

const GLANCE = "At a glance";
const ENDINGS = "Endings";
/** What a list can hold. */
const LISTS: ReadonlySet<string> = new Set(["Achievements", "Words", "Enchantments", "Moments"]);
const LIST = "a list";
const WAY = "Way";
const PROBLEMS = "If something goes wrong";
const ROLES = "Roles";
const REWARDS = "You get";
const CHANGES = "After the quest";
/**
 * Sources that only a person can look up: the export where it can't be named (D), the code of the game (C), a test
 * in the game (G) or only in the Demo of 2025 (T), and what is only inferred (I).
 */
export const BY_HAND = /^[DCTGI]: /;
const COMMENT = /<!-- (.+?) -->/g;
/** Comments that say something about a point and not what it rests on. */
const SETTING =
  /<!-- (?:(for|picture|at|id|path|key|in|gets): (.+?)|(optional|folded|secret|lost|bug)) -->/g;
const NAMED = /^<!-- name: (.+) = (none|[a-z]+\/[a-z0-9-]+) -->$/;
const BANNER = /^<!-- banner: ([a-z]+(?:\/[a-z0-9-]+)+) -->$/;

export class GuideError extends Error {
  constructor(file: string, line: number, problem: string) {
    super(`${file}, line ${line}: ${problem}`);
    this.name = "GuideError";
  }
}

interface Draft {
  title: string;
  passages: Passage[];
  items: Item[];
  after: Passage[];
}
interface Item extends GuideItem {
  items: Item[];
}

/** Reads the written text about a quest. It stops at everything that it doesn't know. */
export function parseGuide(file: string, source: string): Guide {
  const guide = parseText(file, source);
  // A list says what each thing in it asks for or means, so it doesn't need a way to all of them.
  if (guide.way.items.length === 0 && guide.list === null)
    throw new GuideError(file, source.split("\n").length, `"${WAY}" is missing`);
  return guide;
}
/** The same for a few sentences about something that nobody follows step by step, such as a faction. */
export function parseText(file: string, source: string): Guide {
  const lines = source.split("\n");
  const stop = (line: number, problem: string): never => {
    throw new GuideError(file, line, problem);
  };
  const blocks = new Map<string, Draft>();
  const open = (line: number, title: string, as = title): Draft => {
    if (blocks.has(as)) stop(line, `"${as}" stands there twice`);
    const block: Draft = { title, passages: [], items: [], after: [] };
    blocks.set(as, block);
    return block;
  };

  const names = new Map<string, string>();
  let name: string | null = null;
  let banner: string | null = null;
  let block: Draft | null = null;
  /** The points that are open, each with how far it is indented. */
  let points: { indent: number; item: Item }[] = [];
  for (const [index, raw] of lines.entries()) {
    const line = index + 1;
    const text = raw.trimEnd();
    if (text === "") {
      points = [];
      continue;
    }
    const [, same, page] = NAMED.exec(text) ?? [];
    if (same !== undefined && page !== undefined) {
      names.set(same, page);
      continue;
    }
    const [, picture] = BANNER.exec(text) ?? [];
    if (picture !== undefined) {
      banner = picture;
      continue;
    }
    const heading = /^(#+) (.+)$/.exec(text);
    if (heading !== null) {
      const [, level = "", title = ""] = heading;
      if (level === "#" && name === null) {
        name = title;
        block = open(line, title, "");
      } else if (
        level === "##" &&
        name !== null &&
        ([GLANCE, ENDINGS, WAY, PROBLEMS, ROLES].includes(title) || LISTS.has(title))
      )
        block = open(line, title, LISTS.has(title) ? LIST : title);
      else stop(line, `nobody knows the heading "${title}"`);
      continue;
    }
    if (block === null) return stop(line, "the text has to begin with its name");
    const point = /^( *)(-|\d+\.) (.+)$/.exec(text);
    if (point === null) {
      if (text.startsWith(" ")) stop(line, "this is indented, but it is no point of a list");
      const [, title, rest = ""] = /^\*\*(.+?):?\*\*(.*)$/.exec(text) ?? [];
      if (title !== undefined) {
        const as = [REWARDS, CHANGES].find((known) => title.startsWith(known));
        if (as === undefined) return stop(line, `nobody knows the part "${title}"`);
        block = open(line, title, as);
        if (rest !== "") block.passages.push(...passagesOf(file, line, rest));
      } else (block.items.length > 0 ? block.after : block.passages).push(...passagesOf(file, line, text)); // prettier-ignore
      continue;
    }
    const [, { length: indent } = "", bullet = "", words = ""] = point;
    if (block.after.length > 0) stop(line, "a second list in one part");
    points = points.filter((one) => one.indent < indent);
    if (indent > 0 && points.length === 0) stop(line, "this point belongs to no other one");
    const item = itemOf(file, line, bullet !== "-", words);
    (points.at(-1)?.item ?? block).items.push(item);
    points.push({ indent, item });
  }

  if (name === null) return stop(1, "the text has no name");
  const way = blocks.get(WAY) ?? { title: WAY, passages: [], items: [], after: [] };
  return {
    name,
    banner,
    intro: blocks.get("")!.passages,
    points: blocks.get("")!.items,
    glance: blocks.get(GLANCE) ?? null,
    endings: blocks.get(ENDINGS) ?? null,
    list: blocks.get(LIST) ?? null,
    rewards: blocks.get(REWARDS) ?? null,
    changes: blocks.get(CHANGES) ?? null,
    way,
    problems: blocks.get(PROBLEMS) ?? null,
    roles: blocks.get(ROLES) ?? null,
    names,
  };
}

function itemOf(file: string, line: number, isNumbered: boolean, words: string): Item {
  const settings = new Map<string, string>();
  const plain = words
    .replace(SETTING, (_, key?: string, value?: string, flag?: string) => {
      settings.set(key ?? flag!, value ?? "");
      return "";
    })
    .trim();
  const [, title = null, rest = plain] = /^\*\*(.+?)[:.]?\*\*(.*)$/.exec(plain) ?? [];
  const [, own = ""] = title === null ? [] : (/^((?: *<!-- .+? -->)*)/.exec(rest) ?? []);
  const [, picture = null, alt = null] =
    /^(\S+)(?: = (.+))?$/.exec(settings.get("picture") ?? "") ?? [];
  return {
    line,
    title,
    isNumbered,
    isOptional: settings.has("optional"),
    // The name of an ending can hold a comma, so a bar stands between two.
    endings: settings.get("for")?.split(" | ") ?? null,
    picture,
    alt,
    at: settings.get("at") ?? null,
    id: settings.get("id") ?? null,
    gets: settings.get("gets")?.split(" | ") ?? [],
    key: settings.get("key") ?? null,
    explained: settings.get("in")?.split(" | ") ?? [],
    isSecret: settings.has("secret"),
    // Such as `-157.7,-1049.4 -156,-1052`.
    path: (settings.get("path")?.split(" ") ?? []).map((spot) => {
      const [x, y] = spot.split(",").map(Number);
      if (x === undefined || y === undefined || !Number.isFinite(x + y))
        throw new GuideError(file, line, `"${spot}" is no spot of a path`);
      return { x, y };
    }),
    isFolded: settings.has("folded"),
    losesQuest: settings.has("lost"),
    isBug: settings.has("bug"),
    facts: [...own.matchAll(COMMENT)].map(([, comment]) => factOf(file, line, comment!)),
    passages: passagesOf(file, line, rest.slice(own.length)),
    items: [],
  };
}

/** The sentences of a line. Each needs at least one comment that says what it rests on. */
function passagesOf(file: string, line: number, text: string): Passage[] {
  const passages: { text: string; mark: string | null; facts: Fact[] }[] = [];
  let at = 0;
  for (const match of text.matchAll(COMMENT)) {
    const before = text.slice(at, match.index).trim();
    if (before !== "") {
      const [, mark = null, words = before] = /^\*\*(.+?):\*\* (.+)$/.exec(before) ?? [];
      if (words.includes("**")) throw new GuideError(file, line, `bold words within "${words}"`);
      passages.push({ text: words, mark, facts: [] });
    }
    const passage = passages.at(-1);
    if (passage === undefined) throw new GuideError(file, line, "a comment without a sentence");
    passage.facts.push(factOf(file, line, match[1]!));
    at = match.index + match[0].length;
  }
  const rest = text.slice(at).trim();
  if (rest !== "") throw new GuideError(file, line, `nothing says what this rests on: ${rest}`);
  return passages;
}

function factOf(file: string, line: number, comment: string): Fact {
  if (BY_HAND.test(comment)) return { line, where: null, value: comment };
  // A name in quotes can hold a colon.
  const [, where, value] = /^((?:"[^"]*"|[^":])+): (.+)$/.exec(comment) ?? [];
  if (where === undefined || value === undefined)
    throw new GuideError(file, line, `nobody can look up "${comment}"`);
  return { line, where, value };
}

const factsIn = (passages: readonly Passage[]): Fact[] => passages.flatMap(({ facts }) => facts);
const factsBelow = (items: readonly GuideItem[]): Fact[] =>
  items.flatMap((item) => [...item.facts, ...factsIn(item.passages), ...factsBelow(item.items)]);

/** Everything that a text rests on. */
export function factsOf(guide: Guide): Fact[] {
  const { intro, points, glance, endings, list, rewards, changes, way, problems, roles } = guide;
  return [
    ...factsIn(intro),
    ...factsBelow(points),
    ...[glance, endings, list, rewards, changes, way, problems, roles].flatMap((block) =>
      block === null
        ? []
        : [...factsIn(block.passages), ...factsBelow(block.items), ...factsIn(block.after)],
    ),
  ].sort((a, b) => a.line - b.line);
}
