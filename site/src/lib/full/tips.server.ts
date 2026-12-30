// What the cards beside the links show. Everything comes from the functions that the pages and the lists use, so that
// a card can't say anything else than they do.
import type {
  CreatureDocument,
  ItemDocument,
  PersonDocument,
  PlaceDocument,
} from "../../../../pipeline/src/publish/document.ts";
import { character } from "#lib/build.ts";
import { rulesRoute } from "#lib/site.ts";
import { aboutIslands, cavern } from "../guide/places.ts";
import { achievements, listPath } from "./achievementlinks.server.ts";
import { isSure, lookOf } from "./cast.server.ts";
import { adviceOf, glanceOf } from "./creatures.server.ts";
import {
  creation,
  creatures,
  factions,
  isSettlement,
  items,
  itemAt,
  people,
  placeDocuments,
  quests,
  spells,
  typeOf,
  words,
} from "./documents.server.ts";
import { enchantmentsPath, textsOn } from "./enchantments.ts";
import { enchantments } from "./enchantments.server.ts";
import type { Fact } from "./facts.ts";
import { aboutVersions } from "./itemabout.server.ts";
import { factionUrl } from "./factionlinks.server.ts";
import { effectsOf } from "./factions.server.ts";
import { wordId, wordsPath } from "./glossary.server.ts";
import { kindOf } from "./kinds.ts";
import { type Piece, textOf } from "./links.ts";
import { noteOf } from "./lists.server.ts";
import { saidBy } from "./lore.ts";
import { linkOf, pictureFor, questions } from "./lore.server.ts";
import { rulesPage } from "./rulespage.server.ts";
import { personAt } from "./people.server.ts";
import { figureOf, viewOf } from "./photos.ts";
import { photosOf } from "./photos.server.ts";
import { iconUrl } from "./pictures.ts";
import { CAVERN, dangerOf, hasIslands, ISLANDS, placeCard } from "./placeviews.server.ts"; // prettier-ignore
import { sceneAt } from "./quests.server.ts";
import { isAfterQuest, servicesOf } from "./services.server.ts";
import { confirmed, idOf, isTimed } from "./sources.ts";
import { spellTipOf } from "./spells.server.ts";
import { rowOf as rewardRow } from "./character/creation.server.ts";
import { statViewOf } from "./character/stats.server.ts";
import type { TipData, TipFact, Tips } from "./tips.ts";
import { usesOf } from "./uses.server.ts";
import { and, capitalized, lower, someOf } from "./words.ts";

const plain = (text: string | readonly Piece[]) => (typeof text === "string" ? text : textOf(text));
const factsOf = (facts: readonly Fact[]): TipFact[] =>
  facts.map(({ label, value, note, isNone }) => ({
    label,
    value: plain(value),
    ...(note ? { note: plain(note) } : {}),
    ...(isNone ? { isNone } : {}),
  }));
const sentence = (text: string) => (/[.!?]"?$/.test(text) ? text : `${text}.`);
/** So many letters of a longer text stand on a card, always in whole sentences. The page has the rest. */
const LONGEST = 200;
function opened(text: string): string {
  const [first = "", ...others] = text.split(/(?<=[.!?]) (?=\p{Lu})/u);
  return others.reduce(
    ({ all, isFull }, next) => (isFull || all.length + next.length >= LONGEST ? { all, isFull: true } : { all: `${all} ${next}`, isFull }), // prettier-ignore
    { all: first, isFull: false },
  ).all;
}
const lines = (...texts: (string | false | null | undefined)[]) =>
  texts.flatMap((text) => (text ? [text] : []));

function itemTips(item: ItemDocument): Tips {
  const { address, addition, type, versions, uses } = item;
  const kind = kindOf(type).id;
  const isTelling = /^(?:recipes|books)$/.test(kind) || type === "Key";
  const all = aboutVersions(item).map(({ facts, ...about }) => ({ ...about, facts: { ...facts, details: [] } })); // prettier-ignore
  const tipOf = (name: string, at: readonly number[]): TipData => {
    const own = at.map((index) => versions[index]!);
    // The words below the name in the list of its kind. They say what a key opens, or how something is worn.
    const said = noteOf(item, own[0]!);
    const worn = said && !isTelling && kind !== "keys" ? said : "";
    const what = worn.startsWith(type) ? worn : worn && !type.includes(worn) ? `${type}, ${lower(worn)}` : type; // prettier-ignore
    const unsure = own.every(
      ({ sources }) => sources.length > 0 && confirmed(sources).length === 0,
    );
    return {
      of: "item",
      note: usesOf(item).note,
      name: addition ? `${name} (${addition})` : name,
      kind: unsure ? `${what}, unconfirmed` : what,
      look: lookOf(address),
      type,
      about: at.map((index) => all[index]!),
      lines: [
        ...lines(isTelling && said ? sentence(said) : ""),
        // The type says already that a quest needs it.
        ...(type === "Quest item" ? uses.quests.flatMap(({ text }) => (/^Quest item\b/.test(text) ? [] : [text])) : []), // prettier-ignore
      ],
      facts: type === "Quest item" ? [...new Set(uses.quests.flatMap(({ quest }) => quest ?? []))].map((value) => ({ label: "Quest", value })) : [], // prettier-ignore
    };
  };
  const whole = tipOf(item.name, [...versions.keys()]);
  if (versions.length === 1) return { "": whole };
  return {
    "": whole,
    ...Object.fromEntries(
      versions.map((version, at) => [idOf(version), tipOf(version.name, [at])]),
    ),
  };
}

function creatureTip(creature: CreatureDocument): TipData {
  const { address, name, opening } = creature;
  return {
    of: "words",
    name,
    kind: "Creature",
    look: figureOf("creature", photosOf("creature", address).cutout),
    // For a harmless one the first advice is that it is harmless, and the facts leave that open.
    lines: lines(
      opening,
      creature.forms.every(({ attacks }) => attacks.length === 0) && adviceOf(creature)[0],
    ),
    // What a kill brings says nothing about the creature.
    facts: factsOf(glanceOf(creature).filter(({ label }) => label !== "XP")),
  };
}

function personTip(address: string): TipData {
  const { name, kind, opening, glance, figure } = personAt(address);
  return {
    of: "words",
    name,
    kind: kind ?? "Person",
    look: figureOf("person", figure),
    lines: lines(
      textOf(opening),
      // The facts hold those that need no word besides their price.
      ...servicesOf(people.get(address)!)
        .filter(({ title }) => !glance.some(({ label }) => label === title))
        .map(({ brief }) => sentence(brief)),
    ),
    facts: factsOf(glance.filter(({ label }) => label !== "Faction")),
  };
}

/** Who does something for a player in a village, so that nobody goes there in vain or takes it for all there is. */
function helpFacts(helpers: readonly PersonDocument[]): TipFact[] {
  const kinds = [["heal", "Healer"], ["bed", "Bed"], ["repair", "Repairs"]] as const; // prettier-ignore
  const row = (label: string, names: readonly string[]) =>
    names.length > 0 ? [{ label, value: someOf([...new Set(names)]) }] : [];
  return [
    ...kinds.flatMap(([kind, label]) =>
      row(
        label,
        helpers.flatMap(({ name, services }) => {
          const own = services.filter((one) => one.kind === kind);
          if (own.length === 0) return [];
          if (own.every(isAfterQuest)) return [`${name} (after a quest)`];
          return [
            own.every(({ from }) => from !== null)
              ? `${name} (at ${own[0]!.from} or better)`
              : name,
          ];
        }),
      ),
    ),
    ...row("Trains skills", helpers.flatMap(({ name, teaches }) => (teaches.length > 0 ? [name] : []))), // prettier-ignore
    ...row(
      "Travel",
      helpers.flatMap(({ name, rides }) => (rides.length > 0 ? [name] : [])),
    ),
  ];
}

function placeTip(place: PlaceDocument): TipData {
  const { address, name, type, opening, access, shops } = place;
  /** Someone who isn't there from the start would otherwise be missed there. */
  const traders = [
    ...Map.groupBy(
      shops.filter((shop) => shop.page && isSure(shop)),
      ({ merchant }) => merchant,
    ),
  ].map(
    // prettier-ignore
    ([name, same]) => {
      const waits = same.map(({ conditions }) => conditions.find(isTimed)?.short);
      return waits.every(Boolean) ? `${name} (${lower(waits[0]!)})` : name;
    },
  );
  // Nobody goes to a village for a fight, but to those who help there.
  const isVillage = isSettlement(place);
  const danger = dangerOf(place);
  const helpers = isVillage ? place.people.flatMap(({ page }) => people.get(page?.address ?? "") ?? []) : []; // prettier-ignore
  return {
    of: "words",
    name,
    // The first sentence about a settlement or a region says what it is.
    kind: opening !== null && (isVillage || type === "Region") ? "Place" : (typeOf(place) ?? "Place"), // prettier-ignore
    scene: photosOf("place", address).scene,
    lines: lines(opening ?? access),
    facts: [
      ...(danger ? [{ label: "Enemies", value: danger }] : []),
      ...(traders.length > 0 ? [{ label: traders.length > 1 ? "Merchants" : "Merchant", value: and(traders) }] : []), // prettier-ignore
      ...helpFacts(helpers),
    ],
  };
}
/** The two places that only the site tells apart. */
function writtenTip(address: string): TipData {
  const { name, picture, line } = placeCard(address);
  return {
    of: "words",
    name,
    kind: "Place",
    scene: picture,
    lines: [address === CAVERN ? cavern.intro : aboutIslands.intro],
    facts: line ? [{ label: "Creatures", value: line }] : [],
  };
}

const spellTip = (address: string): TipData => {
  const { name, look, school, line, tools } = spellTipOf(spells.get(address)!);
  return {
    of: "spell",
    name,
    kind: school ? `${school} spell` : "Spell",
    look,
    does: line,
    tools,
    lines: [],
  };
};

const medalTip = ({ name, line, icon }: (typeof achievements)[number]): TipData => ({
  of: "words",
  name,
  kind: "Achievement",
  look: { src: icon, isMedal: true },
  lines: [sentence(line)],
  facts: [],
});

function questTips(address: string): Tips {
  const quest = quests.get(address)!;
  const url = `/quests/${address}`;
  return {
    "": {
      of: "words",
      name: quest.name,
      kind: "Quest",
      scene: sceneAt(quest),
      lines: lines(quest.opening, quest.about && `"${opened(quest.about)}"`),
      facts: [],
    },
    // An ending that gives an achievement has its card.
    ...Object.fromEntries(
      achievements.flatMap((one) =>
        one.about
          .filter((page) => page.startsWith(`${url}#`))
          .map((page) => [page.slice(url.length + 1), medalTip(one)]),
      ),
    ),
  };
}

const factionTip = (address: string): TipData => {
  const faction = factions.get(address)!;
  const all = effectsOf(faction);
  const rest = all.length - 3;
  const shown = rest > 0 ? [...all.slice(0, 3), `It changes ${rest} more thing${rest > 1 ? "s" : ""}.`] : all; // prettier-ignore
  return {
    of: "words",
    name: faction.name,
    kind: "Faction",
    look: faction.icon ? iconUrl(faction.icon) : undefined,
    lines: shown,
    facts: [],
  };
};

/** The traits and the races of a new character, all of them parts of one page. */
function creationTips(): Tips {
  const { races, traits } = creation;
  const skillAt = (id: string) => character.stats.find((stat) => stat.id === id)!.name;
  return Object.fromEntries([
    ...traits.map(({ address, name, icon, needs, description, rewards }): [string, TipData] => {
      // The page names a shortcut by the way that it opens, which says nothing here.
      const paid = rewards.flatMap((reward) => (reward.kind === "reply" ? [] : reward.kind === "shortcut" ? ["a shortcut"] : [rewardRow(reward).name])); // prettier-ignore
      return [
        address,
        {
          of: "words",
          name,
          kind: "Trait",
          look: icon ? iconUrl(icon) : undefined,
          lines: lines(description, paid.length === 0 && "Its replies only give you a little XP."),
          facts: [
            ...(needs ? [{ label: "Needs", value: `${skillAt(needs.stat)} ${needs.points}` }] : []),
            ...(paid.length > 0 ? [{ label: "Brings", value: capitalized(someOf(paid)) }] : []),
          ],
        },
      ];
    }),
    ...races.map(({ address, name, description, skills }): [string, TipData] => [
      address,
      {
        of: "words",
        name,
        kind: "Race",
        lines: lines(description),
        facts: skills.map(({ stat, points }) => ({ label: skillAt(stat), value: `+${points}` })),
      },
    ]),
  ]);
}

/** The rules, their notes and the effects, all of them parts of one page. */
function ruleTips(): Tips {
  const kind = "Game Mechanics";
  const word = (name: string, pieces: readonly Piece[], look?: TipData["look"]): TipData => ({ of: "words", name, kind, look, lines: [opened(textOf(pieces))], facts: [] }); // prettier-ignore
  const { topics, effects: groups } = rulesPage;
  return Object.fromEntries([
    ...topics.flatMap(({ id, title, advice, notes, emblem }) => [
      [id, word(title, advice, emblem.picture ? viewOf(emblem.picture) : emblem.icon)] as const,
      ...notes.map((note) => [note.id, word(note.title, note.pieces)] as const),
    ]),
    ...groups.flatMap(
      ({ title, effects }) =>
      effects.map(({ id, name, look, pieces }) => [id, { ...word(name, pieces, look), kind: `Effect ${lower(title)}` }] as const), // prettier-ignore
    ),
  ]);
}

const plainTip = (name: string, kind: string, line: string): TipData => ({ of: "words", name, kind, lines: [line], facts: [] }); // prettier-ignore
const enchantmentTips = (): Tips =>
  Object.fromEntries(
    enchantments.map(({ id, name, look, when, things }) => [
      id,
      { of: "enchantment", name, kind: "Enchantment", look, when, all: textsOn(things), lines: [] },
    ]),
  );
/** The words that the game explains, all of them parts of one page. */
const wordTips = (): Tips =>
  Object.fromEntries(words.map(({ name, meanings }) => [wordId(name), plainTip(name, "Word", meanings.join(" "))])); // prettier-ignore

const statTip = (stat: (typeof character.stats)[number]): TipData => ({
  of: "stat",
  id: stat.id,
  name: stat.name,
  kind: stat.isAttribute ? "Attribute" : "Skill",
  look: stat.icon ? iconUrl(stat.icon) : undefined,
  lines: lines(statViewOf(stat).opening),
});

/** The question alone doesn't say that its page holds the words of other people. */
function loreTip(address: string): TipData {
  const question = questions.get(address)!;
  const who = saidBy(linkOf(question));
  return {
    of: "words",
    name: question.title,
    kind: "Lore",
    scene: pictureFor(question),
    lines: who ? [`What ${who}.`] : [],
    facts: [],
  };
}

/** All cards, by the page that they are about. */
const pages: ReadonlyMap<string, () => Tips> = new Map<string, () => Tips>([
  ...[...items.keys()].map((address) => [`items/${address}`, () => itemTips(itemAt(address))] as const), // prettier-ignore
  ...[...spells.keys()].map((address) => [`spells/${address}`, () => ({ "": spellTip(address) })] as const), // prettier-ignore
  ...[...creatures.values()].map((one) => [`creatures/${one.address}`, () => ({ "": creatureTip(one) })] as const), // prettier-ignore
  ...[...people.keys()].map((address) => [`people/${address}`, () => ({ "": personTip(address) })] as const), // prettier-ignore
  ...[...placeDocuments.values()].map((one) => [`places/${one.address}`, () => ({ "": placeTip(one) })] as const), // prettier-ignore
  ...(hasIslands ? [ISLANDS, CAVERN] : []).map((address) => [`places/${address}`, () => ({ "": writtenTip(address) })] as const), // prettier-ignore
  ...[...quests.keys()].map((address) => [`quests/${address}`, () => questTips(address)] as const),
  ...achievements.filter(({ address, href }) => href === `${listPath}/${address}`).map((one) => [one.href.slice(1), () => ({ "": medalTip(one) })] as const), // prettier-ignore
  ...character.stats.map(
    (stat) => [`character/${stat.address}`, () => ({ "": statTip(stat) })] as const,
  ),
  ["character", creationTips],
  // The page of all factions is in `partly`, so it always has a file. The only one of a game has its card there.
  ["factions", () => ({})],
  ...[...questions.keys()].map((address) => [`lore/${address}`, () => ({ "": loreTip(address) })] as const), // prettier-ignore
  ...(words.length > 0 ? [[wordsPath.slice(1), wordTips] as const] : []),
  [enchantmentsPath.slice(1), enchantmentTips],
  ...[...factions.keys()].map((address) => [factionUrl(address).slice(1), () => ({ "": factionTip(address) })] as const), // prettier-ignore
  [rulesRoute.slice(1), ruleTips],
]);
export const tipPages = [...pages.keys()];
export function tipsOf(page: string): Tips {
  const make = pages.get(page);
  if (!make) throw new Error(`there is no card for ${page}`);
  return make();
}
