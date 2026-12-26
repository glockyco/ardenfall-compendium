import type {
  CastLink,
  Condition,
  Link,
  PlaceLink,
  QuestAfter,
  QuestDeed as Deed,
  GuidePart,
  QuestDocument,
  QuestFollow,
  QuestNote,
  QuestOption as Option,
  QuestReward,
  QuestStep as Step,
} from "../../../../pipeline/src/publish/document.ts";
import { amountOf } from "../../../../pipeline/src/publish/numbers.ts";
import type { CardItem } from "./cards.ts";
import type { Look, Photo } from "./photos.ts";
import { castUrl, faceOf, lookOf, isCutout } from "./cast.server.ts";
import { worldMapOf } from "./creatures.server.ts";
import { insidesOf, spotsAt } from "./insides.server.ts";
import { creatures, people, placeDocuments } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { linked, type Piece, textOf } from "./links.ts";
import { slug } from "./marks.ts";
import { photosOf, questScene } from "./photos.server.ts";
import { guideOf } from "./questguides.server.ts";
import { guidePath } from "#lib/site.ts";
import { conditionText } from "./named.server.ts";
import { quests, questUrlAt } from "./questlinks.server.ts";
import type { Group, PlaceCard, Row } from "./rows.ts";
import { atPlace } from "./words.ts";

/** Where a quest is described, by its name. Undefined for one that nobody with a page starts. */
export const questUrl = (name: string): string | undefined => questUrlAt(slug(name));

const listed = (names: readonly string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join("");

const placeUrl = ({ address }: PlaceLink) => `/places/${address}`;
const placeLink = (place: PlaceLink) => ({ name: place.name, href: placeUrl(place) });
const itemUrl = ({ address }: Link) => (address === null ? undefined : `/items/${address}`);
const castLinks = (page: CastLink | null, name = page?.name): { name: string; href: string }[] => {
  const href = castUrl(page);
  return href !== undefined && name !== undefined ? [{ name, href }] : [];
};

/** A sentence of the documents with links to the quest and the person in it. */
const noteOf = ({ text, quest, pages }: QuestNote): Piece[] => {
  const href = quest === null ? undefined : questUrl(quest.name);
  return linked(text, [
    ...(quest && href ? [{ name: quest.name, href }] : []),
    ...pages.flatMap((page) => castLinks(page)),
  ]);
};
const needOf = (condition: Condition): Piece[] => conditionText(condition, condition.text);

export interface Reward {
  name: string;
  href?: string;
  look?: Look;
}
const rewardOf = ({ text, item }: QuestReward): Reward => {
  const faction = factionNamed(/ reputation with (.+)$/.exec(text)?.[1] ?? "")?.href;
  const href = item === null ? faction : itemUrl(item);
  const look = item === null ? undefined : lookOf(item.address);
  return { name: text, ...(href ? { href } : {}), ...(look ? { look } : {}) };
};

/** Something to say or do, with what it needs. */
export interface QuestDeed {
  label: string;
  isKill: boolean;
  /** What to say before it. */
  before: string[];
  /** What to say after it. */
  then: string[];
  /** Where it is, when that is elsewhere than the step, and what it needs. */
  needs: Piece[][];
  unconfirmed?: string;
}
export interface QuestOption {
  /** Its address on the page. */
  id: string;
  /** How a talk is decided that counts the replies for each side. */
  counted?: {
    title: string;
    way: string[];
    rule: string;
    replies: { text: string; needs: Piece[][] }[];
  };
  /** Something to say and not something to do. */
  isTalk: boolean;
  /** All of them have the same result. */
  deeds: QuestDeed[];
  /** Whether it ends the quest at once, when other options don't. */
  ends: boolean;
  /** Which steps a player can leave out for it. */
  note: string | null;
  /** What the other one says to it. */
  answer: string | null;
  outcome: Piece[][];
  /** What else is different after it. */
  changes: Piece[][];
  journal: string[];
  steps: QuestStep[];
  rewards: Reward[];
  /** What to say next, when one reply leads to several results. */
  branches: { then: string[]; needs: Piece[][]; rewards: Reward[] }[];
}
export interface QuestStep {
  title: string;
  isOptional: boolean;
  journal: readonly string[];
  /** Whom and what it takes, and where that is. */
  lines: Piece[][];
  options: QuestOption[];
  instead: QuestStep[];
  /** One of them is enough. */
  anyOf: QuestStep[];
  note: string | null;
  /** What people give on the way, and what to avoid. */
  hints: Piece[][];
  unconfirmed?: string;
}
/** A step of the page itself, with its number and its spots on the map. */
export interface NumberedStep extends QuestStep {
  number: number;
  spots: Row["spots"];
}

/** Where someone or something is, as a part of a sentence: `in Westford` or `north of Westford`. */
const whereOf = ({ name }: PlaceLink) => atPlace(name);

function linesOf({
  people,
  items,
  place,
  conditions,
}: Pick<Step, "people" | "items" | "place" | "conditions">): Piece[][] {
  const lines: Piece[][] = [];
  const links = place === null ? [] : [{ ...placeLink(place), name: whereOf(place).replace(/^in /, "") }]; // prettier-ignore
  const spot = place === null ? "" : ` ${whereOf(place)}`;
  const talking = people.filter(({ part }) => part === "talk");
  if (talking.length > 0)
    lines.push(
      linked(
        `${listed(talking.map(({ name }) => name))} ${talking.length > 1 ? "are" : "is"}${spot}.`,
        [...talking.flatMap(({ name, page }) => castLinks(page, name)), ...links],
      ),
    );
  for (const { name, page, count, part } of people)
    if (part === "fight")
      lines.push(
        linked(`Fight ${name}${count > 1 ? ` (${count})` : ""}${spot}.`, [
          ...castLinks(page, name),
          ...links,
        ]),
      );
  for (const { item, count, way, from } of items) {
    const href = itemUrl(item);
    const named = amountOf(item.name, count);
    lines.push([
      ...(href ? [{ text: named, href }] : [{ text: named }]),
      ...(way === null
        ? []
        : [{ text: ". " }, ...linked(way, [...links, ...from.flatMap((page) => castLinks(page))])]),
      ...(way === null ? [{ text: "." }] : []),
    ]);
  }
  if (people.length + items.length === 0 && place !== null) {
    const isInside = whereOf(place).startsWith("in ");
    lines.push([
      ...(isInside ? [{ text: "In " }] : []),
      { text: place.name, href: placeUrl(place) },
      { text: "." },
    ]);
  }
  return [...lines, ...conditions.map(needOf)];
}

const stepOf = (step: Step): QuestStep => ({
  title: step.title,
  isOptional: step.optional,
  journal: step.journal,
  lines: linesOf(step),
  options: (step.choice?.options ?? []).map(optionOf),
  instead: step.instead.map(stepOf),
  anyOf: step.anyOf.map(stepOf),
  note: step.note,
  hints: step.hints.map(noteOf),
  ...(step.unconfirmed === null ? {} : { unconfirmed: step.unconfirmed }),
});

/** A quotation that ends a sentence brings its full stop along. */
const ended = (text: string) => (/[.!?]"$/.test(text) ? text : `${text}.`);
const quoted = (label: string) => `"${LABELS.say(label).replaceAll('"', "")}"`;
/** The game writes a deed among the replies in brackets. */
const isDone = (label: string) => /^\[[^\]]*\]$/.test(label);

/** What a reader presses to see what comes of it. It names the deed and not the result. */
const LABELS: Record<Deed["kind"], (label: string) => string> = {
  say: (label) =>
    isDone(label)
      ? label.slice(1, -1)
      : label.startsWith("[")
        ? label
        : `"${label.replaceAll('"', "'")}"`,
  kill: (label) => `Kill ${label}`,
  do: (label) => label,
};
const deedOf = ({ kind, before, label, then, place, conditions, unconfirmed }: Deed): QuestDeed => {
  const own = LABELS[kind](label);
  return {
    label: own,
    isKill: kind === "kill",
    before: before.map((words) => LABELS.say(words)),
    // The game asks once more for some deeds.
    then: then.map((words) => LABELS.say(words)).filter((words) => !own.startsWith(words)),
    needs: [
      ...(place === null ? [] : linesOf({ people: [], items: [], place, conditions: [] })),
      ...conditions.map(needOf),
    ],
    ...(unconfirmed === null ? {} : { unconfirmed }),
  };
};
const idOf = ({ counted, ways }: Option) => slug(counted?.title ?? ways[0]?.label ?? "");
const optionOf = (option: Option): QuestOption => ({
  isTalk: option.ways.some(({ kind, label }) => kind === "say" && !isDone(label)),
  deeds: option.ways.map(deedOf),
  ends: option.ends,
  note: option.note,
  id: idOf(option),
  ...(option.counted
    ? {
        counted: {
          title: LABELS.say(option.counted.title),
          way: option.counted.way.map((words) => LABELS.say(words)),
          rule: option.counted.rule,
          replies: option.counted.replies.map(({ text, conditions, isDouble }) => ({
            text: `${LABELS.say(text)}${isDouble ? " (counts twice)" : ""}`,
            needs: conditions.map(needOf),
          })),
        },
      }
    : {}),
  answer: option.answer,
  outcome: option.outcome.map(noteOf),
  changes: option.changes.map(noteOf),
  journal: [...option.journal],
  steps: option.steps.map(stepOf),
  rewards: option.rewards.map(rewardOf),
  branches: [],
});

/** What someone gives only after the end. */
export interface QuestPayment {
  /** Who gives it, where they are, and after which replies. */
  lines: Piece[][];
  /** What to ask for it. Empty when nobody has to ask. */
  options: QuestOption[];
  rewards: Reward[];
}
/** Everything that one reply can bring. What only some of it needs stands with that. */
function payingOf(all: readonly QuestAfter[]): QuestOption {
  const plain = {
    id: slug(all[0]!.ways[0]!.label),
    isTalk: true,
    ends: false,
    note: null,
    answer: null,
    outcome: [],
    changes: [],
    journal: [],
    steps: [],
  };
  const [first] = all;
  const rewards = first!.rewards.map(rewardOf);
  if (all.length === 1) return { ...plain, deeds: first!.ways.map(deedOf), rewards, branches: [] };
  const each = all.flatMap(({ ways, rewards: own }) =>
    ways.map((way) => ({ deed: deedOf(way), rewards: own.map(rewardOf) })),
  );
  const isShared = (need: readonly Piece[]) =>
    each.every(({ deed }) => deed.needs.some((other) => textOf(other) === textOf(need)));
  const { label, isKill, needs, before } = each[0]!.deed;
  return {
    ...plain,
    deeds: [{ label, isKill, before, then: [], needs: needs.filter(isShared) }],
    rewards: [],
    branches: each.map(({ deed, rewards: own }) => ({
      then: deed.then,
      needs: deed.needs.filter((need) => !isShared(need)),
      rewards: own,
    })),
  };
}

const followOf = ({ quest, when }: QuestFollow) => ({
  name: quest.name,
  href: `/quests/${quest.address}`,
  lines: [[{ text: when }]],
});

/** All payments of one person after the same ends stand together. */
function paymentsOf({ afterwards }: QuestDocument): QuestPayment[] {
  const own = Map.groupBy(afterwards, ({ people, after }) =>
    JSON.stringify([people.map(({ name }) => name), after]),
  );
  return [...own.values()].map((all) => {
    const { people, place, after } = all[0]!;
    const open = all.filter(({ ways }) => ways.length === 0);
    return {
      lines: [
        linked(
          `Talk to ${listed(people.map(({ name }) => name))}${place === null ? "" : ` ${whereOf(place)}`}.`,
          [
            ...people.flatMap(({ name, page }) => castLinks(page, name)),
            ...(place === null
              ? []
              : [{ ...placeLink(place), name: whereOf(place).replace(/^in /, "") }]),
          ],
        ),
        ...(after.length === 0
          ? []
          : [
              [
                {
                  text: ended(`This only works after you choose ${after.map(quoted).join(" or ")}`),
                },
              ],
            ]),
      ],
      options: [
        ...Map.groupBy(
          all.filter(({ ways }) => ways.length > 0),
          ({ ways }) => ways[0]!.label,
        ).values(),
      ].map(payingOf),
      rewards: open.flatMap(({ rewards }) => rewards.map(rewardOf)),
    };
  });
}

/** Everyone whom a player meets on the way. Whom only a choice brings in stays with the choice. */
function castOf({ starts, steps, guide }: QuestDocument): PlaceCard[] {
  const cards = new Map<string, PlaceCard>();
  const add = (name: string, page: CastLink | null, line: string): void => {
    const href = castUrl(page);
    if (page === null || href === undefined || cards.has(href)) return;
    const picture = faceOf(page.kind, page.address);
    cards.set(href, {
      id: slug(name),
      spots: [],
      name,
      href,
      line,
      kind: page.kind === "person" ? "people" : "creatures",
      ...(picture ? { picture, isCutout: isCutout(page.kind, page.address) } : {}),
    });
  };
  for (const { name, page, place } of starts) if (name !== null) add(name, page, place.name);
  const tasks = steps
    .flatMap((step) => [step, ...step.anyOf])
    .flatMap(({ people: own, place }) => own.map(({ name, page }) => ({ name, page, line: place?.name ?? "" }))); // prettier-ignore
  // A written text also names those whom a player can ask instead.
  const named = (part: GuidePart): CastLink[] =>
    [...[part.title, ...part.texts].flatMap((text) => text?.links.flatMap(({ cast }) => cast ?? []) ?? []), ...part.parts.flatMap(named)]; // prettier-ignore
  for (const page of guide?.steps.flatMap(named) ?? []) {
    const homes = (page.kind === "person" ? people : creatures).get(page.address)?.places ?? [];
    const task = tasks.find((one) => one.page?.address === page.address);
    add(page.name, page, task?.line ?? (homes.length === 1 ? homes[0]!.place.name : ""));
  }
  for (const { name, page, line } of tasks) add(name, page, line);
  return [...cards.values()];
}

/** People and creatures apart, because a player talks to some and fights the others. */
const groupsOf = (cards: readonly PlaceCard[]): Group[] =>
  [
    { id: "cast", title: "Characters", cards: cards.filter(({ kind }) => kind === "people") },
    { id: "creatures", title: "Creatures", cards: cards.filter(({ kind }) => kind !== "people") },
  ].filter((group) => group.cards.length > 0);

export function questAt(address: string) {
  const quest = quests.get(address);
  if (!quest) throw new Error(`there is no page for a quest "${address}"`);
  const { name, opening, about, starts, needs, closes, steps, rewards, ending, unconfirmed } =
    quest;
  const [giver] = starts;
  const scene = sceneAt(quest);
  const numbered = steps.map((step, at): NumberedStep => ({
    ...stepOf(step),
    number: at + 1,
    spots: [step, ...step.anyOf].flatMap(({ spots, place }) =>
      spotsAt(spots, place?.address ?? ""),
    ),
  }));
  return {
    address,
    name,
    opening: linked(
      opening,
      giver ? [...castLinks(giver.page), { name: placeNameIn(giver.place), href: placeUrl(giver.place) }] : [], // prettier-ignore
    ),
    about,
    scene,
    guide: guideOf(quest, scene),
    where: giver ? whereOf(giver.place) : null,
    needs: needs.map(noteOf),
    closes: closes.map(noteOf),
    shortcuts: quest.shortcuts,
    steps: numbered,
    insides: insidesOf(numbered),
    // One reply can do more or less before the start than during a step.
    early: quest.early.map(optionOf).map((option) => ({ ...option, id: `early-${option.id}` })),
    rewards: rewards.map(rewardOf),
    bargains: quest.bargains,
    changes: quest.changes.map(noteOf),
    leadsTo: quest.leadsTo.map(followOf),
    blocks: quest.blocks.map(followOf),
    payments: paymentsOf(quest),
    ending,
    groups: groupsOf(castOf(quest)),
    worldMap: worldMapOf("quests", name, giver ? [giver] : []),
    unconfirmed,
  };
}
/** Where the page of the quest tells about an ending that home shows. */
export function endingUrl(ending: string): string {
  const { address = "", guide } = quests.get(guidePath.split("/").at(-1)!) ?? {};
  if (!guide?.endings.some(({ id }) => id === ending))
    throw new Error(`the written text of the quest on home has no ending "${ending}"`);
  return `/quests/${address}#${ending}`;
}

/** The opening says `north of Westford` with a small letter. */
const placeNameIn = (place: PlaceLink) => whereOf(place).replace(/^in /, "");

/** The region of the place in which a quest starts, or the place itself when no region holds it. */
function regionOf({ starts }: QuestDocument): string {
  const place = placeDocuments.get(starts[0]?.place.address ?? "");
  return place?.region?.name ?? place?.name ?? "";
}

/** Such as `Ann Example, Westford`. */
const whereItStarts = ([giver]: QuestDocument["starts"]) =>
  [giver?.name, giver?.place.name].filter(Boolean).join(", ");

/** What stands at the top of a quest: a picture of its own, or that of the place where it starts. */
const sceneAt = ({ address, starts: [giver] }: QuestDocument): Photo | undefined =>
  questScene(address) ?? photosOf("place", giver?.place.address ?? "").scene;

/** So few quests have room for a scene each. */
const FEW = 6;

/** The quests in one list with their scenes, when they are too few for regions. */
export const fewQuests = () =>
  quests.size > FEW
    ? undefined
    : [...quests.values()]
        .toSorted((a, b) => a.name.localeCompare(b.name, "en"))
        .map((quest): CardItem => {
          const scene = sceneAt(quest);
          return {
            name: quest.name,
            href: `/quests/${quest.address}`,
            kind: "quests",
            // What the quest is about, or else who starts it.
            line: quest.guide?.intro[0]?.text ?? whereItStarts(quest.starts),
            ...(scene ? { picture: scene } : {}),
          };
        });

/** All quests by the region in which they start, each with its giver and the place. */
export function questShelves(): Group[] {
  const groups = Map.groupBy(quests.values(), regionOf);
  return [...groups]
    .toSorted(([a], [b]) => a.localeCompare(b, "en"))
    .map(([title, own]) => ({
      id: slug(title),
      title,
      cards: own
        .toSorted((a, b) => a.name.localeCompare(b.name, "en"))
        .map(({ name, address, starts }) => {
          const [giver] = starts;
          const page = giver?.page ?? null;
          const picture = page === null ? undefined : faceOf(page.kind, page.address);
          return {
            id: address,
            spots: [],
            name,
            href: `/quests/${address}`,
            kind: "quests",
            line: whereItStarts(starts),
            ...(page && picture ? { picture, isCutout: isCutout(page.kind, page.address) } : {}),
          };
        }),
    }));
}
