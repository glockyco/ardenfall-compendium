import { bugs } from "./bugs.server.ts";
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
import { pageNamed, wordUrl } from "./glossary.server.ts";
import { enchantmentsPath } from "./enchantments.ts";
import { enchantments, purposeOf } from "./enchantments.server.ts";
import { factionUrl } from "./factionlinks.server.ts";
import { character } from "#lib/build.ts";
import { bugsPath, bugsTitle, rulesRoute } from "#lib/site.ts";
import { title as rulesTitle } from "#lib/guide/topics.ts";
import { type Piece, textOf } from "./links.ts";
import { islandNames, islandsText } from "./islandnames.server.ts";
import { islandId, islandsPath } from "./placelinks.ts";
import { contentOf } from "./places.server.ts";
import { regionOf } from "./regions.server.ts";
import { atPlace, capitalized, lower, NO_WAY } from "./words.ts";
import { listingOf } from "./lists.server.ts";
import { lineOf, lorePath, loreUrl, pictureFor, questions, subjects } from "./lore.server.ts";
import { photosOf } from "./photos.server.ts";
import { piecesOf } from "./guidetext.server.ts";
import { figureOf, viewOf, type Look } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import {
  formOf,
  HANDS,
  kindOf,
  kinds as itemKinds,
  kindsWith,
  listUrl,
  slotUrl,
  typeUrl,
} from "./kinds.ts";
import { questLook } from "./questlinks.server.ts";
import { guideOf, type WayPart, type WayText } from "./questguides.server.ts";
import { rulesPage } from "./gamerules.server.ts";
import { saidIn as toldByNote } from "./topics.server.ts";
import {
  asking,
  common,
  type Entry,
  type Other,
  type SearchIndex,
  small,
  UNOBTAINABLE,
} from "./search.ts";
import { wordsOf } from "./plainwords.ts";
import {
  handWords,
  itemWords,
  shortLists,
  typeWords,
  lists,
  losable,
  openProblems,
  pageWords,
  questList,
  restWords,
  bountyWords,
  serviceWords,
  trainerWords,
} from "./searchlists.ts";
import { servicesOf } from "./services.server.ts";
import { easiest, easiestOf, idOf, rankOf, type Source } from "./sources.ts";
import { startGuide, startLink } from "./start.server.ts";
import { isTable } from "./track.ts";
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
/** The part of a page with the quests that start in a town, another place or a region, for "quests westford". */
function questsAt(place: PlaceDocument): Other[] {
  const { lists, below } = contentOf(place);
  const has = place.type === "Region" ? regionOf(place.address).quests.length > 0 : [...lists, ...below].some(({ id }) => id === "quests"); // prettier-ignore
  return has ? [[`Quests ${atPlace(titleOf(place))}`, "quests", place.region?.name ?? ""]] : [];
}

/** The steps of a quest with their folds, what can go wrong and the endings, each with the address that opens it. */
function questParts(quest: Quest, url = questUrl(quest.name)): Other[] {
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
    else parts.push([part.name, id, place, pageWords[`${url}#${id}`] ?? "", told]);
    return "";
  };
  for (const [at, step] of guide.steps.entries())
    walk(step, step.id ?? `step-${at + 1}`, placeOf(at));
  for (const { id, name: title, texts } of guide.problems) {
    const address = `${url}#${id}`;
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
      questsAt(place),
      "",
      checkedIn(({ place: where }) => where === address),
    ]);
  }
  if (islandsText) {
    const { name, guide } = islandsText;
    const others = islandNames.map((island): Other => [island, islandId(island), name]);
    entries.push([islandsPath, name, at(kinds, "Place"), -1, "", others, "", toldIn(inAll(guide.intro.map(piecesOf)))]); // prettier-ignore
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
    entries.push([startLink.href, startLink.name, at(kinds, "Guide"), -1, "From the beach to Bisawa", questParts(startGuide, startLink.href), "", toldIn(inAll(startGuide.guide.intro.map(piecesOf)))]); // prettier-ignore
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
    const near: Other[] = listingOf(kind).first.length > 0 ? [[`${kind.title} near the start`, "first", kind.title, "best starting beginner early"]] : []; // prettier-ignore
    entries.push([listUrl(kind), kind.title, at(kinds, "List of items"), -1, "", near, words]);
    // The list can show one of these alone, such as heavy armor.
    if (!/^(?:weapons|armor|jewelry)$/.test(kind.id)) continue;
    for (const type of kind.types.filter((one) => [...items.values()].some((item) => item.type === one))) // prettier-ignore
      entries.push([typeUrl(type), type, at(kinds, "List of items"), -1, kind.title, [], typeWords[type] ?? ""]); // prettier-ignore
  }
  for (const { name, list, query, words } of shortLists) {
    const kind = itemKinds.find(({ id }) => id === list)!;
    const [[by, value]] = Object.entries(query) as [[string, string]];
    const isIn = ({ name: own, type, versions }: ItemDocument) =>
      kindOf(type) === kind &&
      (by === "q"
        ? own.toLowerCase().includes(value)
        : by === "slot"
          ? versions.some(({ facts }) => facts.slot === value)
          : by === "type"
            ? type === value
            : formOf(type) === value);
    if ([...items.values()].some((item) => item.obtainable && isIn(item)))
      entries.push([`${listUrl(kind)}?${new URLSearchParams(query)}`, name, at(kinds, "List of items"), -1, kind.title, [], words]); // prettier-ignore
  }
  const slots = new Set([...items.values()].flatMap(({ versions }) => versions.flatMap(({ facts }) => facts.slot ?? []))); // prettier-ignore
  for (const [slot, called] of Object.entries(HANDS))
    if (slots.has(slot)) entries.push([slotUrl(slot), `${called} weapons`, at(kinds, "List of items"), -1, "Weapons", [], handWords[slot]!, `${itemWords["weapons"]} ${shortLists.flatMap(({ list, words }) => (list === "weapons" ? words : [])).join(" ")}`]); // prettier-ignore
  /** Whoever types the whole name of one that gives an ending away has it already or read of it. */
  const secrets = achievements.filter(({ isSecret }) => isSecret).map(({ name, address }): Other => [name, address, "", "", "", "outcome"]); // prettier-ignore
  /** Every enchantment by its name and by the word in the names of its items, with what it is for. */
  const each = enchantments.map((one): Other => [one.name, one.id, purposeOf(one), `enchantment ${one.called ?? ""}`.trim()]); // prettier-ignore
  for (const { name, others, meanings } of words)
    // Whoever looks for a place or a faction wants its page.
    if (pageNamed(name) === undefined && !closedPlaces.some((place) => place.name === name))
      entries.push([wordUrl(name), name, at(kinds, "Word"), -1, meanings[0]!, [], others.join(" ")]); // prettier-ignore
  entries.push([lorePath, "Lore", at(kinds, "The world and its history"), -1, "", [], "story history background canon"]); // prettier-ignore
  for (const question of questions.values()) {
    const { address, title, intro, exchanges, search } = question;
    const said = exchanges.flat().flatMap(({ person, book, quote, note }) => [(person ?? book)!.name, quote, note?.text ?? ""]); // prettier-ignore
    entries.push([loreUrl(address), title, at(kinds, "Lore"), at(icons, viewOf(pictureFor(question))!), "", [], search, toldIn(intro?.text ?? "", ...said)]); // prettier-ignore
  }
  for (const [address, one] of subjects)
    entries.push([loreUrl(address), one.title, at(kinds, "Lore"), at(icons, viewOf(pictureFor(one))!), lineOf(one), [], one.search]); // prettier-ignore
  for (const { name } of closedPlaces)
    entries.push([closedPath, name, at(kinds, "Place"), -1, CLOSED, [], "", "", UNOBTAINABLE]);
  const lost = lostOf();
  const own = lost.isMostly || lost.atRisk > 0 ? [losable] : [];
  for (const { name, href, kind, words: told } of [...lists, ...own])
    entries.push([href, name, at(kinds, kind), -1, "", href === listPath ? secrets : href === enchantmentsPath ? each : [], told]); // prettier-ignore
  // A list of the same name stands before the rule.
  const { topics, drawings } = rulesPage;
  // Each effect has an address, as the notes do.
  const effects = drawings.effects.flatMap((group) => group.effects.map(({ id, name, look, pieces }) => ({ id, title: name, look, pieces }))); // prettier-ignore
  for (const { id, title, advice, lead, notes, icon } of topics)
    entries.push([
      `${rulesRoute}#${id}`,
      title,
      at(kinds, rulesTitle),
      at(icons, icon),
      "",
      (id === "effects" ? effects : notes.map((note) => ({ ...note, look: undefined }))).map((note): Other => [note.title, note.id, title, pageWords[`${rulesRoute}#${note.id}`] ?? "", toldIn(textOf("bugs" in note ? toldByNote(note) : note.pieces)), undefined, note.look ? at(icons, note.look) : undefined]), // prettier-ignore
      "",
      toldIn(inAll([advice, lead])),
    ]);
  entries.push([bugsPath, bugsTitle, at(kinds, "List of bugs"), -1, "", bugs.map(({ id, title, search }): Other => [title, id, "", search]), "bug bugs glitch glitches broken stuck error"]); // prettier-ignore
  entries.push([questList.href, questList.name, at(kinds, questList.kind), -1, "", [], questList.words]); // prettier-ignore
  for (const person of people.values()) {
    const { name, address, services, teaches, takesBounty } = person;
    const url = castUrl({ kind: "person", name, address });
    const entry = entries.find((each) => url !== undefined && each[0] === url);
    if (!entry || (services.length + teaches.length === 0 && !takesBounty)) continue;
    entry[4] = [entry[4], ...servicesOf(person).map(({ brief }) => lower(brief))].join(", ");
    entry[6] = [...services.map(({ kind }) => serviceWords[kind]), ...(teaches.length > 0 ? [trainerWords] : []), ...(takesBounty ? [bountyWords] : [])].join(" "); // prettier-ignore
  }
  // Someone who heals and the potion for it come before the food.
  for (const { address, type, versions, obtainable: canGet } of items.values()) {
    const isHealing = versions.some(({ facts }) => facts.effects.some(({ text }) => /^Restores \d+ Health\b/.test(text))); // prettier-ignore
    const entry = entries.find((each) => each[0] === `/items/${address}`);
    if (entry && isHealing && canGet && /^(?:Food|Potion)$/.test(type)) entry[6] = "heals";
    if (entry && versions.some(({ facts }) => /\bwhile Resting\b/.test(facts.description ?? ""))) entry[6] = restWords; // prettier-ignore
  }
  for (const [url, words] of Object.entries(pageWords)) {
    // A quest without a page of its own shares the address of whoever starts it.
    const entry = entries.find((each) => each[0] === url);
    if (entry) entry[6] = [entry[6], words].filter(Boolean).join(" ");
  }
  return { kinds, icons, entries };
}
