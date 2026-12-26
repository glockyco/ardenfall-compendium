import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { QuestDocument, QuestGuide, QuestOption, QuestStep } from "../publish/document.ts";
import type { Published } from "../publish/site.ts";
import { Names } from "./names.ts";
import { factsOf, type Guide, GuideError, parseGuide } from "./parse.ts";
import { GuideSources } from "./sources.ts";
import { tellGuide } from "./tell.ts";

export interface CheckedGuides {
  /** By the address of the quest. */
  readonly guides: ReadonlyMap<string, QuestGuide>;
  /** What the export says differently, each with its file and line. */
  readonly problems: readonly string[];
  /** What only a person can look up again after an update. */
  readonly byHand: readonly string[];
  /** Names that a text says on purpose, although they have no page. */
  readonly spoken: ReadonlySet<string>;
}

/** So much of a line of the export still fits into a message. */
const LONGEST = 200;

/** Reads every written text of a folder and compares what its sentences rest on with the export. */
export async function checkGuides(folder: string, site: Published): Promise<CheckedGuides> {
  const files = (await readdir(folder)).filter((file) => file.endsWith(".md")).sort();
  if (files.length === 0) throw new Error(`${folder} has no texts about quests.`);
  const sources: Record<string, string> = {};
  for (const file of files) sources[file] = await Bun.file(join(folder, file)).text();
  return checkTexts(sources, site);
}

export function checkTexts(
  texts: Readonly<Record<string, string>>,
  site: Published,
): CheckedGuides {
  const guides = new Map<string, QuestGuide>();
  const problems: string[] = [];
  const byHand: string[] = [];
  const spoken = new Set<string>();
  const sources = new GuideSources(site);
  const names = new Names(site);
  for (const [file, text] of Object.entries(texts)) {
    let guide: Guide;
    try {
      guide = parseGuide(file, text);
    } catch (error) {
      if (!(error instanceof GuideError)) throw error;
      problems.push(error.message);
      continue;
    }
    for (const [name, page] of guide.names) if (page === "none") spoken.add(name);
    const address = file.replace(/\.md$/, "");
    const quest = site.quests.documents.find((one) => one.address === address);
    if (quest?.name !== guide.name) {
      problems.push(`${file}: no quest with the name "${guide.name}" has this address`);
      continue;
    }
    try {
      guides.set(address, tellGuide(file, guide, names, sources, quest.steps));
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      problems.push(error instanceof GuideError ? text : `${file}: ${text}`);
    }
    for (const { line, where, value } of factsOf(guide)) {
      const at = `${file}, line ${line}`;
      if (where === null) {
        byHand.push(`${at}: ${value}`);
        continue;
      }
      try {
        const lines = sources.at(where, guide.name).map(plain);
        if (!lines.some((one) => holds(one, plain(value))))
          problems.push(`${at}: expected ${value}, ${where} says ${closest(lines, plain(value))}`);
      } catch (error) {
        problems.push(`${at}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    const told = factsOf(guide).flatMap(({ where, value }) =>
      where === "page" ? [plain(value)] : [],
    );
    for (const result of resultsOf(quest)
      .map(plain)
      .filter((one) => !ELSEWHERE.test(one)))
      if (!told.some((value) => holds(result, value)))
        problems.push(
          `${file}: the export says "${result}", and no \`page:\` of the text rests on it`,
        );
  }
  return { guides, problems, byHand, spoken };
}

/** The endings of a text say how the quest itself ends, and the site names the achievement. */
const ELSEWHERE = /^(?:The quest (?:fails|goes on|ends)|You get a Steam achievement)\.$/;

/** What a player gets, loses or changes in a quest. A text that leaves one out hides what an ending costs. */
function resultsOf({ rewards, changes, steps, early, afterwards }: QuestDocument): string[] {
  const ofOption = (option: QuestOption): string[] => [
    ...option.rewards.map(({ text }) => text),
    ...[...option.outcome, ...option.changes].map(({ text }) => text),
    ...option.steps.flatMap(ofStep),
  ];
  const ofStep = (step: QuestStep): string[] => [
    ...(step.choice?.options ?? []).flatMap(ofOption),
    ...step.anyOf.flatMap(ofStep),
  ];
  return [
    ...new Set([
      ...rewards.map(({ text }) => text),
      ...changes.map(({ text }) => text),
      ...steps.flatMap(ofStep),
      ...early.flatMap(ofOption),
      ...afterwards.flatMap((one) => one.rewards.map(({ text }) => text)),
    ]),
  ];
}

/** Without what the game only uses to lay a text out. */
const plain = (text: string): string =>
  text
    .replace(/<[^>]*>/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

/** Whole words and numbers only, so that `Aim 3` isn't found in `Aim 30`. */
function holds(line: string, value: string): boolean {
  const before = /^\w/.test(value) ? "(?<!\\w|\\d[.,])" : "";
  const after = /\w$/.test(value) ? "(?!\\w|[.,]\\d)" : "";
  return new RegExp(`${before}${literal(value)}${after}`).test(line);
}

/** What stands there instead: the same words with other numbers, or else the line that shares the most words. */
function closest(lines: readonly string[], value: string): string {
  if (lines.length === 0) return "nothing";
  const numbers = new RegExp(literal(value).replace(/\d+/g, "\\d+"));
  const same = /\d/.test(value) ? lines.flatMap((line) => numbers.exec(line)?.[0] ?? []) : [];
  if (same.length > 0) return same.join(" or ");
  const wanted = new Set(value.toLowerCase().match(/\w+/g));
  const shared = (line: string) =>
    new Set(
      line
        .toLowerCase()
        .match(/\w+/g)
        ?.filter((word) => wanted.has(word)),
    ).size;
  const [best = ""] = lines.toSorted((a, b) => shared(b) - shared(a));
  return best.length > LONGEST ? `${best.slice(0, LONGEST)}...` : best;
}

const literal = (text: string): string => text.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");

/** The documents with the written texts in them. */
export function withGuides(site: Published, guides: ReadonlyMap<string, QuestGuide>): Published {
  const documents = site.quests.documents.map((quest) => ({
    ...quest,
    guide: guides.get(quest.address) ?? null,
  }));
  return { ...site, quests: { ...site.quests, documents } };
}
