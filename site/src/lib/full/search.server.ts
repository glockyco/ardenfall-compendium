import type {
  CreatureDocument,
  ItemDocument,
  PersonDocument,
  PlaceDocument,
} from "../../../../pipeline/src/publish/document.ts";
import { lostOf } from "./questlist.server.ts";
import { achievements, listPath } from "./achievementlinks.server.ts";
import { castUrl, lookOf } from "./cast.server.ts";
import { CLOSED, closedPath } from "./closedplaces.server.ts";
import {
  closedPlaces,
  creation,
  creatures,
  factions,
  items,
  people,
  placeDocuments,
  placeTitle,
  titleOf,
  quests,
  spells,
  typeOf,
  questUrl,
  words,
} from "./documents.server.ts";
import { pageNamed, wordsPath, wordUrl } from "./glossary.server.ts";
import { enchantmentsPath } from "./enchantments.ts";
import { enchantments, purposeOf } from "./enchantments.server.ts";
import { factionUrl } from "./factionlinks.server.ts";
import { character, demoPath, isDemo } from "#lib/build.ts";
import { rulesRoute } from "#lib/site.ts";
import { title as demoTitle } from "#lib/guide/demo.ts";
import { title as rulesTitle } from "#lib/guide/topics.ts";
import { cavernPath, islandsPath } from "#lib/guide/islands.ts";
import { places } from "#lib/guide/places.ts";
import { demoGuide } from "./demoguide.server.ts";
import { type Piece, textOf } from "./links.ts";
import { textAbout } from "./houses.server.ts";
import { contentOf } from "./places.server.ts";
import { regionOf } from "./regions.server.ts";
import { atPlace, capitalized, lower, NO_WAY } from "./words.ts";
import { lorePath, loreUrl, pictureFor, questions } from "./lore.server.ts";
import { photosOf } from "./photos.server.ts";
import { piecesOf } from "./guidetext.server.ts";
import { figureOf, type Photo, viewOf, type Look } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import { beforeId, CAVERN, hasIslands, ISLANDS, placeCard } from "./placeviews.server.ts";
import { HANDS, kindsWith, listUrl, slotUrl, typeUrl } from "./kinds.ts";
import { questLook } from "./questlinks.server.ts";
import { guideOf, type WayPart, type WayText } from "./questguides.server.ts";
import { ruleWords } from "../guide/rulewords.ts";
import { rulesPage } from "./rulespage.server.ts";
import {
  asking,
  common,
  type Entry,
  type Other,
  type SearchIndex,
  small,
  UNOBTAINABLE,
  wordsOf,
} from "./search.ts";
import {
  described,
  early,
  fullWords,
  handWords,
  itemWords,
  lists,
  losable,
  openProblems,
  pageWords as demoWords,
  questList,
  restWords,
  serviceWords,
  trainerWords,
  travelList,
} from "./searchlists.ts";
import { servicesOf } from "./services.server.ts";
import { easiest, easiestOf, idOf, rankOf, type Source } from "./sources.ts";
import { startGuide, startLink } from "./start.server.ts";
import { isTable } from "./track.ts";
/** What players type to find a page or a part of one. The Demo has its own rules, and so its own words for them. */
const pageWords: Record<string, string> = isDemo
  ? { ...demoWords }
  : { ...demoWords, ...ruleWords };
if (!isDemo)
  for (const [address, said] of Object.entries(fullWords))
    pageWords[address] = [pageWords[address], said].filter(Boolean).join(" ");
/** By which players look for someone whose name they don't know: what they wear, and that they trade. */
const seenOn = ({ carries, sells }: PersonDocument) =>
  toldIn(
    ...carries.filter(({ type }) => /^(?:Clothing|Mask|.+ Armor)$/.test(type)).map(({ item }) => item.name), // prettier-ignore
    ...(sells.length > 0 ? ["merchant", "shop", ...sells.map(({ type }) => type)] : []),
  );

/** The words of a text that a search can look for, each once. */
const toldIn = (...texts: string[]) =>
  [...new Set(texts.flatMap(wordsOf))]
    .filter((word) => /^[a-z]{3,}$/.test(word))
    .filter((word) => !small.has(word) && !asking.has(word) && !common.has(word))
    .join(" ");
/** The words of a book or letter, if it is one. */
const readIn = (versions: ItemDocument["versions"]): [] | [string] => {
  const read = toldIn(...versions.flatMap(({ facts }) => facts.book?.pages ?? []));
  return read === "" ? [] : [read];
};
const inAll = (all: readonly (readonly Piece[])[]) => all.map(textOf).join(" ");

type Quest = Parameters<typeof guideOf>[0] & { name: string; steps: readonly { title: string }[] };
/** What players look for in front of a cave by a name of their own, with the row that tells of it. */
const spotsBefore = (address: string, name: string): Other[] => {
  const { spots = {}, called = {} } = (isDemo && places[address]?.before) || {};
  return Object.entries(called).map(([key, [title, words]]): Other => {
    const at = Object.keys(spots).indexOf(key);
    if (at < 0) throw new Error(`no row of ${name} tells of the spot ${key}`);
    return [title, beforeId(at), name, words];
  });
};

/** The part of a page with the quests that start in a town, another place or a region, for "quests westford". */
function questsAt(place: PlaceDocument): Other[] {
  // The written pages of the Demo have parts of their own.
  if (textAbout(place.address)) return [];
  const { lists, below } = contentOf(place);
  const has = place.type === "Region" ? regionOf(place.address).quests.length > 0 : [...lists, ...below].some(({ id }) => id === "quests"); // prettier-ignore
  return has ? [[`Quests ${atPlace(titleOf(place))}`, "quests", place.region?.name ?? ""]] : [];
}

/** The steps of a quest with their folds, what can go wrong and the endings, each with the address that opens it. */
function questParts(quest: Quest): Other[] {
  const guide = guideOf(quest, undefined);
  const { name } = quest;
  // The number stays on the line of its word.
  const placeOf = (at: number) => `${name}, step\u00a0${at + 1}`;
  if (!guide) return quest.steps.map(({ title }, at) => [title, `step-${at + 1}`, placeOf(at)]);
  const saidIn = (texts: readonly WayText[]) => inAll(texts.map(({ pieces }) => pieces));
  const parts: Other[] = [];
  /** What the part and the parts without a name of their own say. The others become names. */
  const walk = (
    part: WayPart,
    id: string | null,
    place: string,
    above = "",
    isChoice = false,
  ): string => {
    const below = isTable(part) ? [] : part.parts;
    const inner = [...below, ...part.folds].map((one) =>
      walk(one, one.id, place, part.name || above, part.below === "decision"),
    );
    const text = [saidIn(part.texts), ...inner].join(" ");
    // Nobody looks for a reply by its words.
    if (id === null || part.name === "" || part.name.startsWith('"')) return text;
    const told = toldIn(text);
    // "Outcome" alone doesn't say of what.
    if (part.name === "Outcome")
      parts.push([`Outcome of "${above}"`, id, place, "", told, "outcome"]);
    // What a player can choose gives away what comes, too.
    else if (isChoice) parts.push([part.name, id, place, "", told, "problem"]);
    else parts.push([part.name, id, place, "", told]);
    return "";
  };
  for (const [at, step] of guide.steps.entries())
    walk(step, step.id ?? `step-${at + 1}`, placeOf(at));
  for (const { id, name: title, texts } of guide.problems) {
    const address = `${questUrl(name)}#${id}`;
    parts.push([title, id ?? "problems", name, pageWords[address] ?? "", toldIn(saidIn(texts)), openProblems.has(address) ? undefined : "problem"]); // prettier-ignore
  }
  for (const { id, name: title } of guide.endings.rows)
    parts.push([title, id, name, "", "", "outcome"]);
  return parts;
}

/** The things in a place that a player can use only with enough points, such as a board that takes strength. */
const checked = creation.openings.flatMap(({ stat, rewards }) =>
  rewards
    .filter(({ kind }) => kind === "object")
    .flatMap(({ text, places }) => places.map(({ address }) => ({ text, stat, place: address }))),
);
const checkedIn = (isHere: (one: (typeof checked)[number]) => boolean) =>
  toldIn(...checked.filter(isHere).map(({ text }) => text));

/** What a merchant always has comes first, then what surely lies somewhere, then what takes luck or a crime. */
function effortOf({ versions }: ItemDocument): number {
  const all = versions.map(({ sources }) => sources);
  const isSold = all
    .flat()
    .some(({ kind, chance }) => kind === "shop" && chance.kind === "certain");
  return isSold ? 0 : 1 + Math.floor(Math.min(...all.map(rankOf)));
}

/** What the attacks of a creature do, which its page explains. */
const attacksIn = ({ forms }: CreatureDocument) =>
  toldIn(
    ...forms.flatMap(({ attacks }) =>
      attacks.flatMap(({ applies, damageType }) => [
        ...applies.map(({ effect }) => effect),
        damageType ?? "",
      ]),
    ),
  );

export function searchIndex(): SearchIndex {
  const kinds: string[] = [];
  const icons: Look[] = [];
  const at = <T extends Look>(list: T[], value: T) => {
    const index = list.indexOf(value);
    return index < 0 ? list.push(value) - 1 : index;
  };
  const entries: Entry[] = [];
  for (const item of items.values()) {
    const { address, name, addition, type, versions, alsoCalled } = item;
    const look = lookOf(address);
    const placeOf = (sources: readonly Source[]) =>
      sources.length > 0 ? easiest(sources, null, true) : `${NO_WAY}.`;
    const way = easiestOf(item, true) ?? `${NO_WAY}.`;
    const others = versions
      .filter((version) => versions.length > 1 && version.name !== name)
      .map((version): [string, string, string] => [
        version.name,
        idOf(version),
        placeOf(version.sources),
      ]);
    const known = new Set([name, ...others.map(([other]) => other)]);
    for (const other of alsoCalled) if (!known.has(other)) others.push([other, "", way]);
    entries.push([
      `/items/${address}`,
      addition ? `${name} (${addition})` : name,
      at(kinds, type),
      look ? at(icons, look) : -1,
      way,
      others,
      "",
      "",
      item.obtainable ? effortOf(item) : UNOBTAINABLE,
      ...readIn(versions),
    ]);
  }
  for (const place of placeDocuments.values()) {
    const { address, name, addition, type, region, ways } = place;
    const [way] = type === "Interior" ? ways.filter(({ to }) => to.address !== address) : [];
    const around = addition
      ? capitalized(addition)
      : way
        ? `Entrance: ${way.to.name}`
        : (region?.name ?? "");
    const view = viewOf(photosOf("place", address).scene);
    entries.push([
      `/places/${address}`,
      name,
      at(kinds, typeOf(place) ?? "Place"),
      view ? at(icons, view) : -1,
      around,
      [...spotsBefore(address, name), ...questsAt(place)],
      "",
      checkedIn(({ place: where }) => where === address),
    ]);
  }
  for (const [path, address] of isDemo && hasIslands
    ? ([
        [islandsPath, ISLANDS],
        [cavernPath, CAVERN],
      ] as const)
    : []) {
    // prettier-ignore
    const { name, picture } = placeCard(address);
    const view = viewOf(picture);
    entries.push([path, name, at(kinds, "Place"), view ? at(icons, view) : -1, "Bisawa", []]); // prettier-ignore
  }
  for (const someone of [...people.values(), ...creatures.values()]) {
    const { kind, address, name, places } = someone;
    const url = castUrl({ kind, address, name })!;
    const all = [...new Set(places.map(({ place }) => placeTitle(place)))];
    const where = all.length > 2 ? `${all.length} places` : all.join(" and ");
    const figure = figureOf(kind, photosOf(kind, address).cutout);
    // The game puts some effects in front of the name, such as "Burning Wolf".
    const called = new Set(
      someone.kind === "creature" ? someone.forms.map((form) => form.name) : [],
    );
    called.delete(name);
    entries.push([
      url,
      name,
      at(kinds, kind === "person" ? "Person" : "Creature"),
      figure ? at(icons, figure) : -1,
      where,
      [...called].map((other): [string, string, string] => [
        other,
        "",
        someone.places.find(({ forms }) => forms.some((label) => someone.forms.some((form) => form.label === label && form.name === other)))?.place.name ?? where, // prettier-ignore
      ]),
      "",
      someone.kind === "creature" ? attacksIn(someone) : `${seenOn(someone)} ${toldIn(...all)}`,
    ]);
  }
  for (const quest of quests.values()) {
    const { name, starts, about } = quest;
    const look = questLook(name);
    entries.push([
      questUrl(name) ?? null,
      name,
      at(kinds, "Quest"),
      look ? at(icons, look) : -1,
      starts[0] ? placeTitle(starts[0].place) : "",
      questParts(quest),
      "",
      toldIn(about ?? "", ...(quest.guide?.intro.map(({ text }) => text) ?? [])),
    ]);
  }
  if (startGuide && startLink)
    entries.push([startLink.href, startLink.name, at(kinds, "Guide"), -1, "From the beach to Bisawa", questParts(startGuide), "", toldIn(inAll(startGuide.guide.intro.map(piecesOf)))]); // prettier-ignore
  for (const { name, line, href, icon, isSecret } of achievements) {
    if (isSecret) continue;
    const look: Look = { src: icon, isMedal: true };
    entries.push([href, name, at(kinds, "Achievement"), at(icons, look), line, []]);
  }
  for (const { address, name, addition, skill, icon, obtainable: canGet } of spells.values())
    entries.push([
      `/spells/${address}`,
      addition ? `${name} (${addition})` : name,
      at(kinds, "Spell"),
      icon ? at(icons, iconUrl(icon)) : -1,
      canGet ? (skill ?? "") : `${NO_WAY}.`,
      [],
      "",
      "",
      canGet ? 0 : UNOBTAINABLE,
    ]);
  for (const { address, name, icon, description, rewards } of creation.traits)
    entries.push([
      `/character#${address}`,
      name,
      at(kinds, "Trait"),
      icon ? at(icons, iconUrl(icon)) : -1,
      "",
      [],
      "",
      toldIn(description, ...rewards.flatMap(({ text, reply }) => [text, reply ?? ""])),
    ]);
  for (const { address, name, called } of creation.races)
    entries.push([`/character#${address}`, name, at(kinds, "Race"), -1, "", [], called.join(" ")]);
  for (const { id, address, name, icon, isAttribute } of character.stats)
    entries.push([
      `/character/${address}`,
      name,
      at(kinds, isAttribute ? "Attribute" : "Skill"),
      icon ? at(icons, iconUrl(icon)) : -1,
      "",
      [],
      "",
      checkedIn(({ stat }) => stat === id),
    ]);
  for (const { address, name, icon, home } of factions.values())
    entries.push([
      factionUrl(address),
      name,
      at(kinds, "Faction"),
      icon ? at(icons, iconUrl(icon)) : -1,
      home && home.name !== name ? home.name : "",
      [],
    ]);
  for (const kind of kindsWith(kinds)) {
    const words = itemWords[kind.id] ?? "";
    entries.push([listUrl(kind), kind.title, at(kinds, "List of items"), -1, "", [], words]);
    // The list can show one of these alone, such as heavy armor.
    if (!/^(?:weapons|armor|jewelry)$/.test(kind.id)) continue;
    for (const type of kind.types.filter((one) => [...items.values()].some((item) => item.type === one))) // prettier-ignore
      entries.push([typeUrl(type), type, at(kinds, "List of items"), -1, kind.title, []]); // prettier-ignore
  }
  const slots = new Set([...items.values()].flatMap(({ versions }) => versions.flatMap(({ facts }) => facts.slot ?? []))); // prettier-ignore
  for (const [slot, called] of Object.entries(HANDS))
    if (slots.has(slot)) entries.push([slotUrl(slot), `${called} weapons`, at(kinds, "List of items"), -1, "Weapons", [], `${handWords[slot]} ${itemWords["weapons"]}`]); // prettier-ignore
  // The guide and the page about the rules tell of the Demo.
  if (demoPath) {
    const { parts, scene } = demoGuide();
    const view = (photo: Photo | undefined) => {
      const look = viewOf(photo);
      return look ? at(icons, look) : -1;
    };
    entries.push([demoPath, demoTitle, at(kinds, "Guide"), view(scene), "", []]);
    for (const { id, title, pictures, text, sections } of parts)
      entries.push([
        `${demoPath}#${id}`,
        title,
        at(kinds, demoTitle),
        view(pictures[0] ?? scene),
        "",
        [
          ...sections.map(({ id: own, title: name, text: said }): Other => [name, own, title, pageWords[`${demoPath}#${own}`] ?? "", toldIn(inAll(said))]), // prettier-ignore
        ],
        "",
        toldIn(inAll(text)),
      ]);
  }
  /** Whoever types the whole name of one that gives an ending away has it already or read of it. */
  const secrets = achievements.filter(({ isSecret }) => isSecret).map(({ name, address }): Other => [name, address, "", "", "", "outcome"]); // prettier-ignore
  /** Every enchantment by its name and by the word in the names of its items, with what it is for. */
  const each = enchantments.map((one): Other => [one.name, one.id, purposeOf(one), `enchantment ${one.called ?? ""}`.trim()]); // prettier-ignore
  // The Demo has nobody who takes a player elsewhere or trains one.
  const isServed = [...people.values()].some(({ rides, teaches }) => rides.length + teaches.length > 0); // prettier-ignore
  if (!isDemo)
    for (const { name, others, meanings } of words)
      // Whoever looks for a place or a faction wants its page.
      if (pageNamed(name) === undefined && !closedPlaces.some((place) => place.name === name))
        entries.push([wordUrl(name), name, at(kinds, "Word"), -1, meanings[0]!, [], others.join(" ")]); // prettier-ignore
  if (questions.size > 0)
    entries.push([lorePath, "Lore", at(kinds, "List of questions"), -1, "", [], "story history background canon"]); // prettier-ignore
  for (const question of questions.values()) {
    const { address, title, intro, exchanges, search } = question;
    const said = exchanges.flat().flatMap(({ person, book, quote, note }) => [(person ?? book)!.name, quote, note?.text ?? ""]); // prettier-ignore
    entries.push([loreUrl(address), title, at(kinds, "Lore"), at(icons, viewOf(pictureFor(question))!), "", [], search, toldIn(intro?.text ?? "", ...said)]); // prettier-ignore
  }
  for (const { name } of closedPlaces)
    entries.push([closedPath, name, at(kinds, "Place"), -1, CLOSED, [], "", "", UNOBTAINABLE]);
  const lost = lostOf();
  const own = isDemo
    ? [early]
    : [described, ...(lost.isMostly || lost.atRisk > 0 ? [losable] : [])];
  for (const { name, href, kind, words: told } of [...lists, ...own])
    if ((isServed || href !== travelList) && (achievements.length > 0 || href !== listPath) && (words.length > 0 || href !== wordsPath)) entries.push([href, name, at(kinds, kind), -1, "", href === listPath ? secrets : href === enchantmentsPath ? each : [], told]); // prettier-ignore
  // A list of the same name stands before the rule.
  const { topics, effects: groups } = rulesPage;
  // Each effect has an address, as the notes do.
  const effects = groups.flatMap((group) => group.effects.map(({ id, name, look, pieces }) => ({ id, title: name, look, pieces }))); // prettier-ignore
  for (const { id, title, advice, lead, notes, emblem } of topics)
    entries.push([
      `${rulesRoute}#${id}`,
      title,
      at(kinds, rulesTitle),
      at(icons, emblem.picture ? viewOf(emblem.picture)! : emblem.icon!),
      "",
      (id === "effects" ? effects : notes).map((note): Other => [note.title, note.id, title, pageWords[`${rulesRoute}#${note.id}`] ?? "", toldIn(textOf(note.pieces)), undefined, "look" in note ? at(icons, note.look) : undefined]), // prettier-ignore
      "",
      toldIn(inAll([advice, lead])),
    ]);
  entries.push([questList.href, questList.name, at(kinds, questList.kind), -1, "", [], questList.words]); // prettier-ignore
  for (const person of people.values()) {
    const { name, address, services, teaches } = person;
    const url = castUrl({ kind: "person", name, address });
    const entry = entries.find((each) => url !== undefined && each[0] === url);
    if (!entry || services.length + teaches.length === 0) continue;
    entry[4] = [entry[4], ...servicesOf(person).map(({ brief }) => lower(brief))].join(", ");
    entry[6] = [...services.map(({ kind }) => serviceWords[kind]), ...(teaches.length > 0 ? [trainerWords] : [])].join(" "); // prettier-ignore
  }
  // Someone who heals and the potion for it come before the food.
  for (const { address, type, versions, obtainable: canGet } of items.values()) {
    const isHealing = versions.some(({ facts }) => facts.effects.some(({ text }) => /^Restores \d+ Health\b/.test(text))); // prettier-ignore
    const entry = entries.find((each) => each[0] === `/items/${address}`);
    if (entry && isHealing && canGet && /^(?:Food|Potion)$/.test(type)) entry[6] = "heals";
    if (entry && versions.some(({ facts }) => /\bwhile Resting\b/.test(facts.description ?? ""))) entry[6] = restWords; // prettier-ignore
  }
  for (const [url, words] of Object.entries(pageWords)) {
    // prettier-ignore
    // A quest without a page of its own shares the address of whoever starts it.
    const entry = entries.find((each) => each[0] === url);
    if (entry) entry[6] = [entry[6], words].filter(Boolean).join(" ");
  }
  return { kinds, icons, entries };
}
