import type {
  QuestDocument,
  QuestNote,
  QuestOption,
} from "../../../../pipeline/src/publish/document.ts";
import { faceOf, isCutout, lookOf } from "./cast.server.ts";
import { people, placeDocuments, placeTitle, quests } from "./documents.server.ts";
import { onWorld } from "./insides.server.ts";
import { itemUrl } from "./itemlinks.server.ts";
import { linked, type Piece } from "./links.ts";
import { placePath } from "./placelinks.ts";
import { photosOf } from "./photos.server.ts";
import { farOf, nearest } from "./regionorder.server.ts";
import type { Look, Photo } from "./photos.ts";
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
  /** How a player can lose it for good. It doesn't name anyone whom the list doesn't name anyway. */
  loss: Piece[] | null;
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
  if (what.does === "complete") return about(`After ${quoted(quest)}`, [quest]);
  if (what.does === "start") return about(`Once you have started ${quoted(quest)}`, [quest]);
  // Which step that is would tell how the other quest goes. The page of this one names it.
  if (what.does === "reach") return about(`Once you are partway through ${quoted(quest)}`, [quest]);
  return about(`During ${quoted(quest)}`, [quest]);
}
/** With a full stop at its end, as the sentence above it in the row has one. */
const stopped = (pieces: readonly Piece[]): Piece[] =>
  /[.!?]$/.test(pieces.at(-1)?.text ?? "") ? [...pieces] : [...pieces, { text: "." }];
/** What it needs, and which quests a player can't have beside it. Both sides say so. */
function notesOf(quest: QuestDocument): Piece[][] {
  const others = (all: QuestDocument["closes"]) => all.flatMap(({ quest: other }) => other ?? []);
  const own = others(quest.closes);
  const isMutual = ({ address }: { address: string }) =>
    others(quests.get(address)?.closes ?? []).some((each) => each.address === quest.address);
  const either = own.filter(isMutual);
  const lost = own.filter((other) => !isMutual(other));
  const ends = quest.blocks.map(({ quest: other }) => other);
  const needs = quest.needs.map((need) => {
    const pieces = needOf(need);
    const isEither = either.some(({ address }) => address === need.quest?.address);
    return isEither ? [...pieces, { text: ". You can only complete one of the two" }] : pieces;
  });
  const said = new Set(quest.needs.map((need) => need.quest?.address));
  return [
    ...needs,
    ...either
      .filter(({ address }) => !said.has(address))
      .map((other) => about(`You can only complete this quest or ${quoted(other)}`, [other])),
    ...lost.map((other) => about(`You can't start it after ${quoted(other)}`, [other])),
    ...(ends.length > 0 ? [about(`You can't start ${and(ends.map(quoted), "or")} after it`, ends)] : []), // prettier-ignore
  ].map(stopped);
}

/** Who has to live for a quest, by its name. */
const needed = Map.groupBy([...people.values()].flatMap(({ name, losses }) => losses.map(({ quest }) => ({ quest, name }))), ({ quest }) => quest); // prettier-ignore
/** The deaths and the replies after which nobody can complete it any more. What each of them does stands on its page. */
function lossOf({ address, name, starts, steps, early, guide }: QuestDocument): Piece[] | null {
  const giver = starts[0]?.name;
  const dead = needed.get(name) ?? [];
  const isGiver = dead.some((one) => one.name === giver);
  const isOther = dead.some((one) => one.name !== giver);
  const optionsIn = ({ choice, anyOf, instead }: QuestDocument["steps"][number]): QuestOption[] => [
    ...(choice?.options ?? []).flatMap((one) => [one, ...one.steps.flatMap(optionsIn)]),
    ...[...anyOf, ...instead].flatMap(optionsIn),
  ];
  const failing = [...steps.flatMap(optionsIn), ...early].filter(({ fails }) => fails).flatMap(({ ways }) => ways); // prettier-ignore
  const isKill = failing.some(({ kind }) => kind === "kill");
  const isReply = failing.some(({ kind }) => kind === "say") || guide?.problems.some(({ losesQuest }) => losesQuest); // prettier-ignore
  const reasons = [
    ...(isReply ? ["you give the wrong reply"] : []),
    ...(isGiver ? [`${giver} dies`] : []),
    ...(isOther || (isKill && !isGiver)
      ? [`someone ${isGiver ? "else in it" : "in it"} dies`]
      : []),
  ];
  if (reasons.length === 0) return null;
  const more = guide && guide.problems.length > 0 ? `${questHref(address)}#problems` : undefined;
  return [
    { text: "You can " },
    { text: "lose it for good", ...(more ? { href: more } : {}) },
    { text: ` if ${and(reasons, "or")}.` },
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
