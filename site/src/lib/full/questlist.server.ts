import type {
  QuestDocument,
  QuestNote,
  QuestOption,
} from "../../../../pipeline/src/publish/document.ts";
import { missable } from "./achievementlinks.server.ts";
import { castUrl, faceOf, isCutout, lookOf } from "./cast.server.ts";
import { people, placeDocuments, placeTitle, quests } from "./documents.server.ts";
import { onWorld } from "./insides.server.ts";
import { itemUrl } from "./itemlinks.server.ts";
import { piecesOf } from "./guidetext.server.ts";
import { inOne, linked, type Piece, textOf } from "./links.ts";
import { takenFrom, withoutQuest } from "./services.server.ts";
import { placePath } from "./placelinks.ts";
import { photosOf } from "./photos.server.ts";
import { farOf, nearest } from "./regionorder.server.ts";
import { figureOf, type Look, type Photo } from "./photos.ts";
import type { RowSpot } from "./rows.ts";
import { slug } from "./marks.ts";
import { and, atPlace } from "./words.ts";

/** One quest of the list, with what helps a player to choose it. */
export interface QuestEntry {
  /** Its address, which the browser also keeps when the reader ticks it. */
  id: string;
  kind: "quests";
  name: string;
  href: string;
  giver: { name: string; href?: string; picture?: Photo } | null;
  where: Piece[];
  /** What the quest asks for. */
  ask: string;
  /** How it goes together with other quests, and what it needs. */
  notes: Piece[][];
  /** Whether a player can lose it for good with a reply. */
  loss: Piece[] | null;
  /** Whether a player can lose it with a reply or for another quest, or another one for it. */
  isAtRisk: boolean;
  /** Whether it is lost once the one who starts it is dead, as most quests are. */
  endsWithGiver: boolean;
  /** Whether it stands below the quest that it follows. */
  follows: boolean;
  /** Such as `400 Diyuul` and `250 XP`. */
  pay: string[];
  things: { name: string; href?: string; look?: Look }[];
  spots: RowSpot[];
}
export interface QuestRegion {
  id: string;
  name: string;
  href?: string;
  picture?: Photo;
  quests: QuestEntry[];
}

export interface QuestNeighbours {
  region: string;
  /** The list of all of them. */
  href: string;
  /** `from` says who starts it and where. */
  quests: { name: string; href: string; look?: Look; from?: string }[];
}

const questHref = (address: string) => `/quests/${address}`;
const named = (quest: { name: string; address: string }) => ({ name: quest.name, href: questHref(quest.address) }); // prettier-ignore
const about = (text: string, all: readonly { name: string; address: string }[]) => linked(text, all.map(named)); // prettier-ignore
const quoted = ({ name }: { name: string }) => `"${name}"`;

/** The quest that has to come first for every character. */
const before = ({ needs }: QuestDocument) =>
  needs.find(({ quest, about: what }) => quest !== null && what?.kind === "first" && !what.isForSome)?.quest?.address; // prettier-ignore

function needOf({ quest, text, about: what }: QuestNote): Piece[] {
  if (quest === null) return [{ text }];
  if (what?.kind !== "first" || what.isForSome) return about(text, [quest]);
  if (what.does === "complete") return about(`Only after you complete ${quoted(quest)}`, [quest]);
  if (what.does === "start")
    return about(`Available once you have started ${quoted(quest)}`, [quest]);
  // Which step that is would tell how the other quest goes. The page of this one names it.
  if (what.does === "reach")
    return about(`Available once you are partway through ${quoted(quest)}`, [quest]);
  return about(`Only during ${quoted(quest)}`, [quest]);
}
/** With a full stop at its end, as the sentence above it in the row has one. */
const stopped = (pieces: readonly Piece[]): Piece[] =>
  /[.!?]$/.test(pieces.at(-1)?.text ?? "") ? [...pieces] : [...pieces, { text: "." }];
const closedBy = ({ closes }: Pick<QuestDocument, "closes">) => closes.flatMap(({ quest: other }) => other ?? []); // prettier-ignore
/** The quests of which a player can only complete one with this one. Both sides say so. */
export const rivalsOf = (quest: QuestDocument) =>
  closedBy(quest).filter(
    (other) =>
    closedBy(quests.get(other.address) ?? { closes: [] }).some((each) => each.address === quest.address), // prettier-ignore
  );
/** What it needs, and which quests a player can't have beside it. */
function notesOf(quest: QuestDocument): Piece[][] {
  const either = rivalsOf(quest);
  const lost = closedBy(quest).filter((other) => !either.includes(other));
  const ends = quest.blocks.map(({ quest: other }) => other);
  const needs = quest.needs.map((need) => {
    const pieces = needOf(need);
    const isEither = either.some(({ address }) => address === need.quest?.address);
    return isEither ? [...pieces, { text: ". You can't complete both quests" }] : pieces;
  });
  const said = new Set(quest.needs.map((need) => need.quest?.address));
  return [
    ...needs,
    ...either
      .filter(({ address }) => !said.has(address))
      .map((other) =>
        about(`You can complete either this quest or ${quoted(other)}, but not both`, [other]),
      ),
    ...lost.map((other) => about(`You can't start this quest after ${quoted(other)}`, [other])),
    ...(ends.length > 0 ? [about(`You can't start ${and(ends.map(quoted), "or")} after it`, ends)] : []), // prettier-ignore
  ].map(stopped);
}

/** Who has to live for a quest, by its name. */
const needed = Map.groupBy([...people.values()].flatMap(({ name, losses }) => losses.map(({ quest }) => ({ quest, name }))), ({ quest }) => quest); // prettier-ignore
/** Whether nobody can complete it any more once the one who starts it is dead. */
const endsWithGiver = ({ name, starts }: QuestDocument) =>
  (needed.get(name) ?? []).some((one) => one.name === starts[0]?.name);
/** Whether one of the replies ends it for good. Which one, only its page tells. */
function hasWrongReply({ steps, early, guide }: QuestDocument): boolean {
  const optionsIn = ({ choice, anyOf, instead }: QuestDocument["steps"][number]): QuestOption[] => [
    ...(choice?.options ?? []).flatMap((one) => [one, ...one.steps.flatMap(optionsIn)]),
    ...[...anyOf, ...instead].flatMap(optionsIn),
  ];
  const failing = [...steps.flatMap(optionsIn), ...early].filter(({ fails }) => fails);
  return (
    failing.some(({ ways }) => ways.some(({ kind }) => kind === "say")) ||
    (guide?.problems.some(({ losesQuest }) => losesQuest) ?? false)
  );
}
function lossOf(quest: QuestDocument): Piece[] | null {
  if (!hasWrongReply(quest)) return null;
  // Without a text that names the reply, nothing on the page answers which one it is.
  const reply = quest.guide?.problems.find(({ losesQuest }) => losesQuest);
  const more = reply && `${questHref(quest.address)}#${reply.id ?? slug(reply.title?.text ?? "")}`;
  return [
    { text: "You can " },
    { text: "lose it for good", ...(more ? { href: more } : {}) },
    { text: " with a wrong reply." },
  ];
}

function entryOf(quest: QuestDocument, follows: boolean): QuestEntry {
  const { address, name, starts, guide, about: journal, rewards } = quest;
  const [giver] = starts;
  const page = giver?.page ?? null;
  const picture = page && isCutout(page.kind, page.address) ? faceOf(page.kind, page.address) : undefined; // prettier-ignore
  const place = giver?.place;
  return {
    id: address,
    kind: "quests",
    name,
    href: questHref(address),
    giver: giver?.name
      ? {
          name: giver.name,
          ...(page ? { href: `/${page.kind === "person" ? "people" : "creatures"}/${page.address}` } : {}), // prettier-ignore
          ...(picture ? { picture } : {}),
        }
      : null,
    where: place ? linked(atPlace(placeTitle(place)), [{ name: atPlace(placeTitle(place)).replace(/^in /, ""), href: placePath(place) }]) : [], // prettier-ignore
    ask: guide?.intro.map(({ text }) => text).join(" ") ?? journal ?? "",
    notes: notesOf(quest),
    loss: lossOf(quest),
    isAtRisk: hasWrongReply(quest) || closedBy(quest).length + quest.blocks.length > 0,
    endsWithGiver: endsWithGiver(quest),
    follows,
    pay: rewards.flatMap(
      ({ text, item, standing }) =>
      standing === null && (item === null || item.address === "diyuul" || item.name === "Diyuul") ? text : [], // prettier-ignore
    ),
    things: rewards.flatMap(({ text, item }) => {
      if (item === null || item.name === "Diyuul") return [];
      const [href, look] = [itemUrl(item), lookOf(item.address)];
      return { name: text, ...(href ? { href } : {}), ...(look ? { look } : {}) };
    }),
    spots: giver && place ? onWorld(giver.spots, place.address) : [],
  };
}

/** The region of a place, or the place itself where no region holds it. */
function regionOf({ starts }: QuestDocument) {
  const place = placeDocuments.get(starts[0]?.place.address ?? "");
  return place?.region?.address ?? place?.address ?? "";
}
/** Those who start a chain by their way from the start, each with all that follow it. */
function inOrder(own: readonly QuestDocument[]): QuestEntry[] {
  const here = new Set(own.map(({ address }) => address));
  const far = ({ starts: [giver] }: QuestDocument) => farOf(giver?.spots[0]);
  const near = own.toSorted((a, b) => far(a) - far(b) || a.name.localeCompare(b.name, "en"));
  const withRest = (quest: QuestDocument, follows: boolean): QuestEntry[] => [
    entryOf(quest, follows),
    ...near.filter((each) => before(each) === quest.address).flatMap((each) => withRest(each, true)), // prettier-ignore
  ];
  return near
    .filter((quest) => !here.has(before(quest) ?? ""))
    .flatMap((quest) => withRest(quest, false));
}

/** All quests by region, from the start of the game outward. */
export const questRegions = (): QuestRegion[] =>
  [...Map.groupBy(quests.values(), regionOf)]
    .toSorted(([a], [b]) => nearest(a) - nearest(b))
    .map(([address, own]) => {
      const place = placeDocuments.get(address);
      if (!place) throw new Error(`a quest starts nowhere: ${own[0]!.name}`);
      const { scene } = photosOf("place", address);
      return {
        id: slug(place.name),
        name: place.name,
        href: placePath(place),
        ...(scene ? { picture: scene } : {}),
        quests: inOrder(own),
      };
    });

/** The other quests of the same region, in the order of the list. Null where there is none. */
export function neighboursOf(address: string): QuestNeighbours | null {
  const region = questRegions().find(({ quests }) => quests.some(({ id }) => id === address));
  const others = region?.quests.filter(({ id }) => id !== address) ?? [];
  if (!region || others.length === 0) return null;
  return {
    region: region.name,
    href: `/quests#${region.id}`,
    quests: others.map(({ name, href, giver, where }) => {
      const look = figureOf("person", giver?.picture);
      const from = [giver?.name, textOf(where)].filter(Boolean).join(" ");
      return { name, href, ...(look ? { look } : {}), ...(from ? { from } : {}) };
    }),
  };
}

/** What the list says above its quests: whether most end with whoever starts them, and how many end with a reply. */
export function lostOf() {
  const all = questRegions().flatMap((region) => region.quests);
  return {
    isMostly: all.filter((quest) => quest.endsWithGiver).length > all.length / 2,
    atRisk: all.filter(({ isAtRisk }) => isAtRisk).length,
  };
}
/** What a player loses for good with a quest: what someone sells or does for them, or an achievement. */
export interface Loss {
  name: string;
  href: string;
  look?: Look;
  /** Such as `Healing`. */
  what: string;
  line: Piece[];
}
/** The quests that take something besides other quests, in the order of the list. */
export function lostBesides(): { id: string; name: string; href: string; losses: Loss[] }[] {
  const taken = [...people.values()].flatMap((person) => {
    const href = castUrl({ kind: "person", name: person.name, address: person.address });
    if (!href) return [];
    const look = figureOf("person", isCutout("person", person.address) ? faceOf("person", person.address) : undefined); // prettier-ignore
    return takenFrom(person).map(({ quest, what, when }) => ({ quest, loss: { name: person.name, href, ...(look ? { look } : {}), what, line: when } })); // prettier-ignore
  });
  const awards = missable.map(({ name, entry, icon, texts }) => {
    const quest = texts.flatMap(({ links }) => links.flatMap((link) => link.quest?.name ?? [])).at(-1); // prettier-ignore
    if (!quest) throw new Error(`no quest ends the achievement ${name}`);
    const line = inOne(texts.map((one) => (one.text.includes(`"${quest}"`) ? [{ text: withoutQuest(one.text, quest) }] : piecesOf(one)))); // prettier-ignore
    return { quest, loss: { name, href: entry, look: { src: icon, isMedal: true as const }, what: "Achievement", line } }; // prettier-ignore
  });
  const all = Map.groupBy([...taken, ...awards], ({ quest }) => quest);
  const listed = questRegions().flatMap((region) => region.quests);
  const groups = listed.flatMap(({ id, name, href }) => {
    const own = all.get(name);
    return own ? [{ id, name, href, losses: own.map(({ loss }) => loss) }] : [];
  });
  const missing = [...all.keys()].filter((name) => !groups.some((one) => one.name === name));
  if (missing.length > 0) throw new Error(`the list has no quest ${missing.join(", ")}`);
  return groups;
}
