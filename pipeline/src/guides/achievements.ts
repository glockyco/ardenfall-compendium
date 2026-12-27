import type { AchievementDocument, AchievementLink, AchievementsDocument, QuestGuide } from "../publish/document.ts"; // prettier-ignore
import type { Published } from "../publish/site.ts";
import { slug } from "../publish/text.ts";
import type { CheckedGuides } from "./check.ts";
import { checkFacts } from "./facts.ts";
import { Names } from "./names.ts";
import { type Guide, GuideError, type GuideItem, parseGuide } from "./parse.ts";
import type { GuideSources } from "./sources.ts";
import { tellGuide } from "./tell.ts";

/** The text with the list of all achievements and the way to them. Every other file is a guide to one. */
const LIST = "list.md";
const itemsOf = (list: Guide): readonly GuideItem[] => list.achievements?.items ?? [];

/** The names of the achievements, for the texts about quests. A list that can't be read has none yet. */
export function linksOf(texts: Readonly<Record<string, string>>): AchievementLink[] {
  const text = texts[LIST];
  if (text === undefined) return [];
  try {
    return itemsOf(parseGuide(LIST, text)).flatMap(({ title }) =>
      title === null ? [] : [{ name: title, address: slug(title) }],
    );
  } catch (error) {
    if (error instanceof GuideError) return [];
    throw error;
  }
}

/** Reads the texts about achievements and compares them with the export, as `checkTexts` does with those about quests. */
export function checkAchievements(
  texts: Readonly<Record<string, string>>,
  site: Published,
  sources: GuideSources,
  quests: ReadonlyMap<string, QuestGuide>,
): Pick<CheckedGuides, "problems" | "byHand" | "spoken"> & {
  document: AchievementsDocument | null;
} {
  // prettier-ignore
  const problems: string[] = [];
  const byHand: string[] = [];
  const spoken = new Set<string>();
  const nothing = { document: null, problems, byHand, spoken };
  if (Object.keys(texts).length === 0) return nothing;
  const names = new Names(site, linksOf(texts), true);
  const known = keysIn(site);

  /** What a text says, or null after a problem. */
  const read = (file: string): { guide: Guide; told: QuestGuide } | null => {
    const at = `achievements/${file}`;
    try {
      const guide = parseGuide(at, texts[file]!);
      for (const [name, page] of guide.names) if (page === "none") spoken.add(name);
      checkFacts(at, guide, sources, problems, byHand);
      return { guide, told: tellGuide(at, guide, names, sources, []) };
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      problems.push(error instanceof GuideError ? text : `${at}: ${text}`);
      return null;
    }
  };
  if (texts[LIST] === undefined) {
    problems.push(`achievements: ${LIST} is missing`);
    return nothing;
  }
  const list = read(LIST);
  if (list === null) return nothing;

  const all = itemsOf(list.guide).flatMap(({ line, title, key, explained, passages }) => {
    const stop = (problem: string): [] => {
      problems.push(`achievements/${LIST}, line ${line}: ${problem}`);
      return [];
    };
    const [action, ...more] = passages;
    if (title === null || key === null || action === undefined || more.length > 0)
      return stop("an achievement needs its name, its key and one sentence");
    if (!known.has(key)) return stop(`the game never gives an achievement "${key}"`);
    const address = slug(title);
    const file = `${address}.md`;
    if ((texts[file] === undefined) === (explained === null))
      return stop(`${title} needs either a text of its own or a page that explains it`);
    const missing = explained === null ? null : missingIn(explained, site, quests);
    if (missing !== null) return stop(missing);
    const own = explained === null ? read(file) : null;
    if (own !== null && own.guide.name !== title)
      return stop(`${file} is about "${own.guide.name}"`);
    const guide = own?.told ?? null;
    return [{ kind: "achievement", address, name: title, key, action: action.text.replace(/\.$/, ""), explained, guide } satisfies AchievementDocument]; // prettier-ignore
  });
  for (const file of Object.keys(texts))
    if (
      file !== LIST &&
      !itemsOf(list.guide).some(({ title }) => `${slug(title ?? "")}.md` === file)
    )
      problems.push(`achievements/${file}: the list has no such achievement`);
  const { intro, steps } = list.told;
  return { document: { intro, all, steps }, problems, byHand, spoken };
}

/** Every achievement that a rule or a conversation of the game gives. */
function keysIn({ items: { context } }: Published): ReadonlySet<string> {
  const { quests, dialogues } = context.loaded.snapshot;
  return new Set(
    [...quests.filter(({ disabled }) => !disabled), ...dialogues].flatMap(({ graph }) =>
      (graph?.nodes ?? []).flatMap(({ actions }) =>
        actions.flatMap(({ kind, name }) => (kind === "giveAchievement" ? (name ?? []) : [])),
      ),
    ),
  );
}

/** Why the page of a quest doesn't explain it. Only the build of the site knows the other pages. */
function missingIn(
  explained: string,
  { quests }: Published,
  guides: ReadonlyMap<string, QuestGuide>,
): string | null {
  const [, address, part] = /^quests\/([^#]+)(?:#(.+))?$/.exec(explained) ?? [];
  if (address === undefined) return null;
  if (!quests.documents.some((one) => one.address === address)) return `no quest has the address ${address}`; // prettier-ignore
  const endings = guides.get(address)?.endings ?? [];
  return part === undefined || endings.some(({ id }) => id === part)
    ? null
    : `the text about ${address} has no ending "${part}"`;
}
