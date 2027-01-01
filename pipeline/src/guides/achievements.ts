import type { AchievementDocument, AchievementGroup, AchievementLink, AchievementsDocument, QuestGuide } from "../publish/document.ts"; // prettier-ignore
import type { Published } from "../publish/site.ts";
import { slug } from "../publish/text.ts";
import type { CheckedGuides } from "./check.ts";
import { checkFacts } from "./facts.ts";
import { Names } from "./names.ts";
import { type Guide, GuideError, type GuideItem, parseGuide } from "./parse.ts";
import type { GuideSources } from "./sources.ts";

/** The text with the list of all achievements in their groups. */
const LIST = "list.md";
/** A point with others below it is the heading of a group. */
const isGroup = ({ items }: GuideItem) => items.length > 0;
interface Listed {
  readonly item: GuideItem;
  readonly group: GuideItem | null;
}
const itemsOf = (list: Guide): readonly Listed[] =>
  (list.list?.items ?? []).flatMap((item): Listed[] =>
    isGroup(item) ? item.items.map((one) => ({ item: one, group: item })) : [{ item, group: null }],
  );
const idOf = ({ id, title }: GuideItem) => id ?? slug(title ?? "");

/** The names of the achievements, for the texts about quests. A list that can't be read has none yet. */
export function linksOf(texts: Readonly<Record<string, string>>): AchievementLink[] {
  const text = texts[LIST];
  if (text === undefined) return [];
  try {
    return itemsOf(parseGuide(LIST, text)).flatMap(({ item: { title } }) =>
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

  if (texts[LIST] === undefined) {
    problems.push(`achievements: ${LIST} is missing`);
    return nothing;
  }
  let list: Guide;
  try {
    list = parseGuide(`achievements/${LIST}`, texts[LIST]);
  } catch (error) {
    if (!(error instanceof GuideError)) throw error;
    problems.push(error.message);
    return nothing;
  }
  for (const [name, page] of list.names) if (page === "none") spoken.add(name);
  checkFacts(`achievements/${LIST}`, list, sources, problems, byHand);
  if ([...list.intro, ...list.way.passages, ...list.way.items].length > 0)
    problems.push(`achievements/${LIST}: only the list of achievements has a place on the site`);

  const listed = itemsOf(list);
  const all = listed.flatMap(({ item, group }) => {
    const { line, title, key, explained, passages, isSecret, losesQuest } = item;
    const stop = (problem: string): [] => {
      problems.push(`achievements/${LIST}, line ${line}: ${problem}`);
      return [];
    };
    if (title === null || key === null || passages.length === 0 || isGroup(item))
      return stop("an achievement needs its name, its key and a sentence");
    if (group === null) return stop(`${title} stands in no group`);
    if (!known.has(key)) return stop(`the game never gives an achievement "${key}"`);
    const address = slug(title);
    if (explained.length === 0) return stop(`${title} needs a page that explains it`);
    for (const page of explained) {
      const missing = missingIn(page, site, quests);
      if (missing !== null) return stop(missing);
    }
    // The site shows it below its quest, once a reader asks how that one can end.
    if (isSecret && !explained.every((page) => page.startsWith("quests/")))
      return stop(`${title} is secret, so the page of a quest has to explain it`);
    const link = names.linker(list);
    return [{ kind: "achievement", address, name: title, key, texts: passages.map(link), explained, group: idOf(group), isSecret, isMissable: losesQuest } satisfies AchievementDocument]; // prettier-ignore
  });
  for (const file of Object.keys(texts))
    if (file !== LIST) problems.push(`achievements/${file}: only ${LIST} tells of achievements`);
  const groups = (list.list?.items ?? []).filter(isGroup).map((group): AchievementGroup => ({
    id: idOf(group),
    heading: group.title ?? "",
    texts: group.passages.map(names.linker(list)),
  }));
  return { document: { groups, all }, problems, byHand, spoken };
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
