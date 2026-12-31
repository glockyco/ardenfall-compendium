import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type {
  AchievementsDocument,
  EnchantmentDocument,
  LoreDocument,
  QuestDocument,
  QuestGuide,
  QuestOption,
  QuestStep,
  SaidFact,
  ServiceFact,
  WordDocument,
} from "../publish/document.ts";
import { checkAchievements, linksOf } from "./achievements.ts";
import type { Published } from "../publish/site.ts";
import { checkFactions, saidOf, withSaid } from "./factions.ts";
import { checkPlaces, withSights } from "./places.ts";
import { checkFacts, holds, plain } from "./facts.ts";
import { checkLore } from "./lore.ts";
import { checkEnchantments, checkWords, LIST } from "./lists.ts";
import { Names } from "./names.ts";
import { factsOf, type Guide, GuideError, type GuideItem, parseGuide } from "./parse.ts";
import { slipsIn } from "./slips.ts";
import { GuideSources } from "./sources.ts";
import { tellGuide } from "./tell.ts";

export interface CheckedGuides {
  /** By the address of the quest. */
  readonly guides: ReadonlyMap<string, QuestGuide>;
  readonly achievements: AchievementsDocument | null;
  /** What each faction is, by its address. */
  readonly factions: ReadonlyMap<string, readonly SaidFact[]>;
  /** What a player sees at a place, by its address. */
  readonly places: ReadonlyMap<string, string>;
  /** Both in the order and the groups of their lists. */
  readonly words: readonly WordDocument[];
  readonly enchantments: readonly EnchantmentDocument[];
  /** The questions about the world. Null without a text. */
  readonly lore: LoreDocument | null;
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
  /** Only places with something to see that their page can't list have one. */
  readonly places?: Texts;
  /** Without a list, the words and the enchantments stand in no groups. */
  readonly words?: Texts;
  readonly enchantments?: Texts;
  /** Without them, the site has no pages about the lore. */
  readonly lore?: Texts;
}

export function checkTexts(
  texts: Texts,
  site: Published,
  { achievements: awards = {}, factions: groups = {}, places: sights = {}, words = {}, enchantments = {}, lore: asked = {} }: OtherTexts = {}, // prettier-ignore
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
    problems.push(...undoubted(guide, quest).map((problem) => `${file}: ${problem}`));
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
  problems.push(...site.items.context.world.moments.wording.problems());
  const { snapshot, rows } = site.items.context.loaded;
  const known = {
    people: site.cast.people,
    traits: snapshot.balance.characterCreation.traitChoices.flatMap(({ id }) => rows.trait.get(id)?.name ?? []), // prettier-ignore
  };
  for (const [file, text] of [texts, awards, groups, sights].flatMap((all) => Object.entries(all)))
    problems.push(...slipsIn(file, text, known));
  const told = checkAchievements(awards, site, sources, guides);
  problems.push(...told.problems);
  byHand.push(...told.byHand);
  const said = checkFactions(groups, site, sources);
  problems.push(...said.problems);
  byHand.push(...said.byHand);
  for (const name of [...told.spoken, ...said.spoken]) spoken.add(name);
  const seen = checkPlaces(sights, site, sources);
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
  const lore = checkLore(asked, site, sources);
  problems.push(...lore.problems);
  byHand.push(...lore.byHand);
  return {
    guides,
    achievements: told.document,
    factions: said.factions,
    places: seen.places,
    words: lists.words.documents,
    enchantments: lists.enchantments.documents,
    lore: lore.lore,
    problems,
    byHand,
    spoken,
  };
}

/**
 * The tasks of the journal that nobody has confirmed and of which the text says nothing. A reader of the walkthrough
 * looks for a doubt at its step and doesn't know the names of the journal.
 */
function undoubted({ way }: Guide, { steps }: QuestDocument): string[] {
  const doubted = steps.flatMap(({ title, unconfirmed }) => (unconfirmed === null ? [] : title));
  const all = (items: readonly GuideItem[]): GuideItem[] =>
    items.flatMap((item) => [item, ...all(item.items)]);
  const telling = all(way.items).filter(({ open }) => open.length > 0);
  const told = new Set(telling.flatMap(({ open }) => open));
  return [
    ...doubted
      .filter((title) => !told.has(title))
      .map((title) => `"${title}" is unconfirmed, and no step says so with \`open: ${title}\``),
    ...[...told]
      .filter((title) => !doubted.includes(title))
      .map((title) => `nothing about "${title}" is unconfirmed anymore`),
    ...telling
      .filter(({ passages }) => !passages.some(({ text }) => /\bunconfirmed\b/i.test(text)))
      .map(({ line }) => `line ${line} never says what is unconfirmed`),
  ];
}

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
  }: Pick<CheckedGuides, "guides" | "achievements" | "factions" | "places" | "words" | "enchantments" | "lore">, // prettier-ignore
): Published {
  const documents = site.quests.documents.map((quest) => {
    const guide = guides.get(quest.address) ?? null;
    // A written text says at its own steps what is unconfirmed.
    return { ...quest, guide, unconfirmed: guide === null ? quest.unconfirmed : null };
  });
  return {
    ...site,
    achievements,
    words,
    enchantments,
    lore,
    factions: { ...site.factions, factions: withSaid(site.factions.factions, factions) },
    places: { ...site.places, documents: withSights(site.places.documents, places) },
    quests: { ...site.quests, documents },
  };
}
