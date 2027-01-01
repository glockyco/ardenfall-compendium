import type { BugDocument } from "../publish/document.ts";
import type { Published } from "../publish/site.ts";
import type { CheckedGuides } from "./check.ts";
import { checkFacts } from "./facts.ts";
import { LIST } from "./lists.ts";
import { Names } from "./names.ts";
import { factsOf, type Guide, GuideError, type GuideItem, parseText } from "./parse.ts";
import type { GuideSources } from "./sources.ts";

// Each file of `bugs` tells of one known bug of the game, and its name is the address on the page. `list.md` puts them
// into an order. Nobody may find a bug on the site that nobody has seen in the version that its text names.

const SETTINGS = ["seen", "again", "picture", "search"] as const;
const SETTING = /^<!-- (seen|again|picture|search|fixed): (.+) -->$/;
const PARTS = ["What to do", "How to see it", "Cause", "On other pages"] as const;
const NONE = "none";
/** What to do after an update: play it again, or look whether a row or a class has changed. */
const AGAIN = /^(play|watch) (.+)$/;
/** The pages that show a note. */
const NOTED = /^((?:(?:items|places)\/|(?:game-mechanics|quests\/[a-z0-9-]+)#)[a-z0-9-]+): (.+)$/s;
const PICTURED = /^(?:items|people|creatures|places)\//;

export interface BugText {
  readonly title: string;
  readonly settings: ReadonlyMap<string, string>;
  readonly text: Guide;
  /** Null for a part that says `none`. */
  readonly parts: Readonly<Record<(typeof PARTS)[number], Guide | null>>;
}

/** Reads the parts of a file, each as a few sentences with their sources. */
export function parseBug(file: string, source: string): BugText {
  const lines = source.split("\n").map((line) => line.trimEnd());
  const settings = new Map<string, string>();
  const headings: { title: string; from: number }[] = [];
  for (const [index, line] of lines.entries()) {
    const [, key, value] = SETTING.exec(line) ?? [];
    if (key !== undefined && value !== undefined) {
      settings.set(key, value);
      lines[index] = "";
    } else if (line.startsWith("## ")) headings.push({ title: line.slice(3), from: index });
  }
  for (const key of SETTINGS)
    if (!settings.has(key)) throw new GuideError(file, 1, `it needs <!-- ${key}: ... -->`);
  if (headings.map(({ title }) => title).join() !== PARTS.join())
    throw new GuideError(file, 1, `it needs the headings ${PARTS.join(", ")} in this order`);
  // The names of pages stand above the first heading and hold for every part. The numbers of the lines stay the same.
  const partOf = (from: number, to: number) =>
    parseText(file, lines.map((line, at) => (at === 0 || (at > from && at < to) || line.startsWith("<!-- name: ") ? line : "")).join("\n")); // prettier-ignore
  const text = partOf(0, headings[0]!.from);
  const parts = headings.map(({ title, from }, index) => {
    const to = headings[index + 1]?.from ?? lines.length;
    const isNone =
      lines
        .slice(from + 1, to)
        .join("")
        .trim() === NONE;
    if (isNone && title !== "What to do" && title !== "On other pages")
      throw new GuideError(file, from + 1, `"${title}" needs a text`);
    return [title, isNone ? null : partOf(from, to)] as const;
  });
  for (const [title, part] of [["The text", text] as const, ...parts])
    if (part !== null && part.intro.length + part.points.length === 0)
      throw new GuideError(file, 1, `"${title}" is empty`);
  return { title: text.name, settings, text, parts: Object.fromEntries(parts) as BugText["parts"] };
}

/** Reads the known bugs in the order of their list. */
export function checkBugs(
  texts: Readonly<Record<string, string>>,
  site: Published,
  sources: GuideSources,
): Pick<CheckedGuides, "problems" | "byHand" | "bugs" | "spoken"> {
  const problems: string[] = [];
  const byHand: string[] = [];
  const spoken = new Set<string>();
  const names = new Names(site, []);
  const { gameVersion } = site.items.context.loaded.snapshot.build;
  // No text links money, but it has a picture.
  const isPictured = (page: string) => names.has(page) || site.items.documents.some(({ address }) => `items/${address}` === page); // prettier-ignore
  const { [LIST]: list, ...files } = texts;
  const order = (list ?? "").split("\n").flatMap((line) => /^- ([a-z0-9-]+)$/.exec(line)?.[1] ?? []); // prettier-ignore
  for (const file of Object.keys(files))
    if (!order.includes(file.replace(/\.md$/, "")))
      problems.push(`bugs/${LIST}: ${file} stands nowhere in it`);
  const bugs = order.flatMap((id): BugDocument[] => {
    const at = `bugs/${id}.md`;
    const source = files[`${id}.md`];
    if (source === undefined) {
      problems.push(`bugs/${LIST}: there is no ${at}`);
      return [];
    }
    try {
      const { title, settings, text, parts } = parseBug(at, source);
      const all = [text, ...Object.values(parts).filter((part) => part !== null)];
      for (const [name, page] of text.names) if (page === NONE) spoken.add(name);
      for (const part of all) checkFacts(at, part, sources, problems, byHand);
      const [seen, again, picture] = [settings.get("seen")!, settings.get("again")!, settings.get("picture")!]; // prettier-ignore
      const fixed = settings.get("fixed") ?? null;
      const stop = (problem: string): never => {
        throw new GuideError(at, 1, problem);
      };
      if (isNewer(seen, gameVersion)) stop(`nobody can have seen it in ${seen} yet`);
      if (!all.flatMap(factsOf).some(({ where, value }) => where === null && value.startsWith("G: ") && value.split(/[\s,:]+/).includes(seen))) // prettier-ignore
        stop(`no source says that somebody saw it in ${seen}, such as <!-- G: played in ${seen} -->`); // prettier-ignore
      if (fixed !== null && !isNewer(fixed, seen)) stop(`it can't be fixed in ${fixed} and seen in ${seen}`); // prettier-ignore
      // One version long, its players read that it is gone. Later, it would only make the list longer.
      if (fixed !== null && fixed !== gameVersion) stop(`it was fixed in ${fixed}, so remove the file`); // prettier-ignore
      if (!AGAIN.test(again))
        stop('"again" says "play" and a name, or "watch" and what can change');
      if (!PICTURED.test(picture) || !isPictured(picture)) stop(`no page ${picture} has a picture`);
      const [first, ...others] = text.points;
      if (others.length > 0 || (first && (!first.isFolded || first.title === null)))
        stop("the text can keep one thing closed, as a point with a name and <!-- folded -->");
      const link = names.linker(text);
      const open = text.intro.map(link);
      const sentences = (part: Guide | null) => {
        if (part && part.points.length > 0) stop("only the text and the notes can have points");
        return (part?.intro ?? []).map(link);
      };
      return [
        {
          id,
          title,
          text: open,
          secret: first ? { title: first.title!, texts: first.passages.map(link) } : null,
          help: sentences(parts["What to do"]),
          how: sentences(parts["How to see it"]),
          cause: sentences(parts.Cause),
          notes: (parts["On other pages"]?.points ?? []).map((point) => noteOf(at, point, names)),
          picture,
          search: settings.get("search")!,
          seen,
          fixed,
        },
      ];
    } catch (error) {
      const words = error instanceof Error ? error.message : String(error);
      problems.push(error instanceof GuideError ? words : `${at}: ${words}`);
      return [];
    }
  });
  return { bugs, problems, byHand, spoken };
}

/** `items/broken-oar: It breaks.`, in the words of the page on which it stands. */
function noteOf(at: string, { line, passages }: GuideItem, names: Names) {
  const text = passages.map((passage) => (passage.mark ? `${passage.mark}: ` : "") + passage.text);
  const [, page, said] = NOTED.exec(text.join(" ")) ?? [];
  if (page === undefined || said === undefined)
    throw new GuideError(at, line, "a note is the page of an item or a place, or a part of a quest or of game-mechanics, a colon and what it says"); // prettier-ignore
  if (!page.startsWith("game-mechanics#") && !names.has(page.replace(/#.*/, "")))
    throw new GuideError(at, line, `there is no page ${page}`);
  return { page, text: said };
}

const isNewer = (one: string, other: string) =>
  one.localeCompare(other, "en", { numeric: true }) > 0;

/** What to do about each bug after an update of the game, unless somebody has seen it in the new version already. */
export function bugsToTry(
  texts: ReadonlyMap<string, string>,
  version: string,
  /** The names of everything that the update changed. */
  changed: readonly string[],
): string[] {
  return [...texts].flatMap(([file, text]) => {
    const { title, settings } = parseBug(file, text);
    if (settings.get("seen") === version || settings.has("fixed")) return [];
    const again = settings.get("again")!;
    const watched = /^watch (.+)$/.exec(again)?.[1];
    const state = watched === undefined ? "" : changed.some((name) => name.includes(watched)) ? ", which has changed" : ", which is the same"; // prettier-ignore
    return [`${title}: ${again}${state}`];
  });
}
