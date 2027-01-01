import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type {
  AchievementsDocument,
  BugDocument,
  EnchantmentDocument,
  GuidePart,
  PlaceText,
  LoreDocument,
  QuestDocument,
  QuestGuide,
  QuestOption,
  QuestStep,
  SaidFact,
  ServiceFact,
  WrittenDocument,
  WordDocument,
} from "../publish/document.ts";
import { checkAchievements, linksOf } from "./achievements.ts";
import { checkBugs } from "./bugs.ts";
import type { Published } from "../publish/site.ts";
import { checkFactions, saidOf, withSaid } from "./factions.ts";
import { checkPlaces, withAbout } from "./places.ts";
import { checkFacts, holds, plain } from "./facts.ts";
import { checkLore } from "./lore.ts";
import { checkEnchantments, checkWords, LIST } from "./lists.ts";
import { Names } from "./names.ts";
import { factsOf, type Guide, GuideError, parseGuide } from "./parse.ts";
import { slipsIn } from "./slips.ts";
import { GuideSources } from "./sources.ts";
import { checkIslands, checkStart } from "./alone.ts";
import { tellGuide } from "./tell.ts";

export interface CheckedGuides {
  /** By the address of the quest. */
  readonly guides: ReadonlyMap<string, QuestGuide>;
  readonly achievements: AchievementsDocument | null;
  /** What each faction is, by its address. */
  readonly factions: ReadonlyMap<string, readonly SaidFact[]>;
  /** What a player wants to know about a place, by its address. */
  readonly places: ReadonlyMap<string, PlaceText>;
  /** Both in the order and the groups of their lists. */
  readonly words: readonly WordDocument[];
  readonly enchantments: readonly EnchantmentDocument[];
  /** The questions about the world. Null without a text. */
  readonly lore: LoreDocument | null;
  /** The way through the start of the game. Null without a text. */
  readonly start: WrittenDocument | null;
  /** The ways up to the floating islands. The same. */
  readonly islands: WrittenDocument | null;
  /** The known bugs of the game, in the order of their list. */
  readonly bugs: readonly BugDocument[];
  /** What the export says differently, each with its file and line. */
  readonly problems: readonly string[];
  /** What only a person can look up again after an update. */
  readonly byHand: readonly string[];
  /** Names that a text says on purpose, although they have no page. */
  readonly spoken: ReadonlySet<string>;
}

/** Reads every written text of a folder and compares what its sentences rest on with the export. */
export async function checkGuides(folder: string, site: Published): Promise<CheckedGuides> {
  const texts = await textsOf(folder);
  if (Object.keys(texts).length === 0) throw new Error(`${folder} has no texts about quests.`);
  const others = async (name: string) =>
    existsSync(join(folder, name)) ? await textsOf(join(folder, name)) : {};
  return checkTexts(texts, site, {
    achievements: await others("achievements"),
    factions: await others("factions"),
    places: await others("places"),
    words: await others("words"),
    enchantments: await others("enchantments"),
    lore: await others("lore"),
    lorePages: await others("lore-pages"),
    start: await others("start"),
    islands: await others("islands"),
    bugs: await others("bugs"),
  });
}

async function textsOf(folder: string): Promise<Record<string, string>> {
  const files = (await readdir(folder)).filter((file) => file.endsWith(".md")).sort();
  const texts: Record<string, string> = {};
  for (const file of files) texts[file] = await Bun.file(join(folder, file)).text();
  return texts;
}

type Texts = Readonly<Record<string, string>>;
/** The texts that belong to no quest, by their folders. */
interface OtherTexts {
  /** Without them, the site has no page about achievements. */
  readonly achievements?: Texts;
  /** Without one, the page of a faction doesn't say who they are. */
  readonly factions?: Texts;
  /** Without one, the page of a place only says where it is and lists what is there. */
  readonly places?: Texts;
  /** Without a list, the words and the enchantments stand in no groups. */
  readonly words?: Texts;
  readonly enchantments?: Texts;
  /** Without them, the site has no pages about the lore. */
  readonly lore?: Texts;
  /** Without one, a page tells no lore of its own. */
  readonly lorePages?: Texts;
  /** Without it, the site has no page about the first hour. */
  readonly start?: Texts;
  /** Without it, the site has no page about the floating islands. */
  readonly islands?: Texts;
  /** Without them, the site knows of no bugs. */
  readonly bugs?: Texts;
}

export function checkTexts(
  texts: Texts,
  site: Published,
  { achievements: awards = {}, factions: groups = {}, places: sights = {}, words = {}, enchantments = {}, lore: asked = {}, lorePages: subjects = {}, start: begun = {}, islands: aloft = {}, bugs: known = {} }: OtherTexts = {}, // prettier-ignore
): CheckedGuides {
  const guides = new Map<string, QuestGuide>();
  const problems: string[] = [];
  const byHand: string[] = [];
  const spoken = new Set<string>();
  const sources = new GuideSources(site);
  const names = new Names(site, linksOf(awards));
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
      const told = tellGuide(file, guide, names, sources, quest.steps);
      const services = servicesAfter(quest);
      const endings = told.endings.map((ending) => {
        const item = guide.endings?.items.find(({ title }) => title === ending.name);
        const facts = (item?.items ?? []).flatMap(({ passages }) => passages.flatMap((one) => one.facts)); // prettier-ignore
        return {
          ...ending,
          services: facts.flatMap(({ where, value }) => (where === "page" ? (services.get(value) ?? []) : [])), // prettier-ignore
        };
      });
      guides.set(address, { ...told, endings });
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      problems.push(error instanceof GuideError ? text : `${file}: ${text}`);
    }
    checkFacts(file, guide, sources, problems, byHand);
    const told = factsOf(guide).flatMap(({ where, value }) =>
      where === "page" ? [plain(value)] : [],
    );
    const results = [...new Set(resultsOf(quest).map(plain))].filter((one) => !ELSEWHERE.test(one));
    for (const result of results)
      if (!told.some((value) => tells(value, result, results)))
        problems.push(
          `${file}: the export says "${result}", and no \`page:\` of the text rests on it`,
        );
  }
  const got = new Set([...guides.values()].flatMap(({ steps }) => steps.flatMap(getsIn)));
  for (const { name, address, obtainable, versions } of site.items.documents)
    if (obtainable && versions.some(({ facts }) => facts.questItem) && !got.has(address))
      problems.push(`no step of a quest says \`gets: ${address}\`, so the page of ${name} can't show where to get it`); // prettier-ignore
  problems.push(...site.items.context.world.moments.wording.problems());
  const { snapshot, rows } = site.items.context.loaded;
  const spelled = {
    people: site.cast.people,
    traits: snapshot.balance.characterCreation.traitChoices.flatMap(({ id }) => rows.trait.get(id)?.name ?? []), // prettier-ignore
  };
  for (const [file, text] of [texts, awards, groups, sights, begun, aloft, known].flatMap((all) =>
    Object.entries(all),
  ))
    problems.push(...slipsIn(file, text, spelled));
  const told = checkAchievements(awards, site, sources, guides);
  problems.push(...told.problems);
  byHand.push(...told.byHand);
  const said = checkFactions(groups, site, sources);
  problems.push(...said.problems);
  byHand.push(...said.byHand);
  const seen = checkPlaces(sights, site, sources);
  for (const name of [...told.spoken, ...said.spoken, ...seen.spoken]) spoken.add(name);
  problems.push(...seen.problems);
  byHand.push(...seen.byHand);
  const lists = {
    words: checkWords(words[LIST], site, sources, (at, passage) => saidOf(at, passage, { mark: null, text: passage.text, links: [] }, site)), // prettier-ignore
    enchantments: checkEnchantments(enchantments[LIST], site, sources),
  };
  for (const { problems: own, byHand: hand } of [lists.words, lists.enchantments]) {
    problems.push(...own);
    byHand.push(...hand);
  }
  const lore = checkLore(asked, subjects, site, sources);
  problems.push(...lore.problems);
  byHand.push(...lore.byHand);
  const first = checkStart(begun, site, sources);
  const islands = checkIslands(aloft, site, sources);
  const bugs = checkBugs(known, site, sources);
  for (const one of [first, islands, bugs]) {
    for (const name of one.spoken) spoken.add(name);
    problems.push(...one.problems);
    byHand.push(...one.byHand);
  }
  return {
    guides,
    achievements: told.document,
    factions: said.factions,
    places: seen.places,
    words: lists.words.documents,
    enchantments: lists.enchantments.documents,
    lore: lore.lore,
    start: first.document,
    islands: islands.document,
    bugs: bugs.bugs,
    problems,
    byHand,
    spoken,
  };
}

/** The items that a player gets in a step or in a part of it. */
const getsIn = ({ gets, parts, folds }: GuidePart): string[] => [
  ...gets,
  ...[...parts, ...folds].flatMap(getsIn),
];

/** The endings of a text say how the quest itself ends, and the site names the achievement. */
const ELSEWHERE = /^(?:The quest (?:fails|goes on|ends)|You get a Steam achievement)\.$/;

/**
 * Whether a value stands for this result and no other one. The name of whoever likes a player better for it stands in
 * many sentences, and "+30 reputation" doesn't say with whom when a quest gives as much with two.
 */
const tells = (value: string, result: string, results: readonly string[]): boolean =>
  holds(result, value) &&
  (/\d/.test(value) || !/^[+-]?\d/.test(result)) &&
  (value === result || !/\breputation\b/.test(value) || results.filter((one) => holds(one, value)).length === 1); // prettier-ignore

/** Every option of a quest, with those within others. */
function optionsOf({ steps, early }: QuestDocument): QuestOption[] {
  const ofOption = (option: QuestOption): QuestOption[] => [
    option,
    ...option.steps.flatMap(ofStep),
  ];
  const ofStep = (step: QuestStep): QuestOption[] => [
    ...(step.choice?.options ?? []).flatMap(ofOption),
    ...step.anyOf.flatMap(ofStep),
  ];
  return [...steps.flatMap(ofStep), ...early.flatMap(ofOption)];
}

/** What a player gets, loses or changes in a quest. A text that leaves one out hides what an ending costs. */
function resultsOf(quest: QuestDocument): string[] {
  const { rewards, changes, afterwards } = quest;
  const texts = (all: readonly { readonly text: string }[]) => all.map(({ text }) => text);
  return [
    ...new Set([
      ...texts(rewards),
      ...texts(changes),
      ...optionsOf(quest).flatMap((one) => [...texts(one.rewards), ...texts(one.outcome), ...texts(one.changes)]), // prettier-ignore
      ...afterwards.flatMap((one) => texts(one.rewards)),
    ]),
  ];
}

/** What people do for a player after a quest or no longer do, by the sentence on which a written text rests. */
function servicesAfter(quest: QuestDocument): Map<string, ServiceFact> {
  const notes = [...quest.changes, ...optionsOf(quest).flatMap(({ outcome, changes }) => [...outcome, ...changes])]; // prettier-ignore
  return new Map(
    notes.flatMap(({ text, about }) => (about?.kind === "service" ? [[text, about] as const] : [])),
  );
}

/** The documents with the written texts in them. */
export function withGuides(
  site: Published,
  {
    guides,
    achievements,
    factions,
    places,
    words,
    enchantments,
    lore,
    start,
    islands,
    bugs,
  }: Pick<CheckedGuides, "guides" | "achievements" | "factions" | "places" | "words" | "enchantments" | "lore" | "start" | "islands" | "bugs">, // prettier-ignore
): Published {
  const documents = site.quests.documents.map((quest) => {
    const guide = guides.get(quest.address) ?? null;
    return { ...quest, guide };
  });
  return {
    ...site,
    achievements,
    words,
    enchantments,
    lore,
    start,
    islands,
    bugs,
    factions: { ...site.factions, factions: withSaid(site.factions.factions, factions) },
    places: { ...site.places, documents: withAbout(site.places.documents, places) },
    quests: { ...site.quests, documents },
  };
}
