import type {
  CastLink,
  Link,
  PlaceLink,
  QuestDocument,
  QuestNote,
  QuestOption,
  QuestReward,
  QuestStep,
} from "../../../../pipeline/src/publish/document.ts";
import { hasGuide, hasQuestPages } from "#lib/build.ts";
import { guidePath } from "#lib/site.ts";
import { castUrl } from "./cast.server.ts";
import { documentsIn, items } from "./documents.server.ts";
import { slug } from "./marks.ts";
import { photosOf } from "./photos.server.ts";
import { figureOf, type Look, viewOf } from "./photos.ts";

/** Every quest of the documents. */
export const allQuests = documentsIn<QuestDocument>("quests");
/** The quests that have a page. */
export const quests = hasQuestPages ? allQuests : new Map<string, QuestDocument>();

/** Where a quest is described: on its page, in the guide, or with whoever starts it. */
export function questUrlAt(address: string): string | undefined {
  const path = `/quests/${address}`;
  if (quests.has(address) || (hasGuide && path === guidePath)) return path;
  const starter = castUrl(allQuests.get(address)?.starts[0]?.page ?? null);
  return starter && `${starter}#quests`;
}

/**
 * What a player sees at the start of a quest, which stands for it in every list: who starts it, or else the place.
 * On the page of `besides` it is the place, because their own picture says nothing there.
 */
export function questLook(name: string, besides?: string): Look | undefined {
  const [start] = allQuests.get(slug(name))?.starts ?? [];
  if (!start) return undefined;
  const { page, place } = start;
  const figure =
    page && castUrl(page) !== besides
      ? figureOf(page.kind, photosOf(page.kind, page.address).cutout)
      : undefined;
  return figure ?? viewOf(photosOf("place", place.address).scene);
}

/** A quest whose page leads to another page, with the part that one has in it. */
export interface QuestPart {
  name: string;
  href: string;
  /** Such as `Step 3: Find the well`. An ending stays untold. */
  text: string;
  look?: Look;
}

/** What is said of a part when no single step says more. */
export const PART = "Part of the quest";
/** So many numbers still say something. */
const MOST_STEPS = 4;

/** The parts by the address of the page that a quest leads to. */
const parts = new Map<string, Map<string, { numbers: Map<number, string>; isReward: boolean }>>();

function partsOf(quest: QuestDocument): void {
  const add = (
    href: string | null | undefined,
    step: readonly [number, string] | null,
    isReward = false,
  ): void => {
    if (href == null) return;
    const own = parts.get(href) ?? new Map<string, { numbers: Map<number, string>; isReward: boolean }>(); // prettier-ignore
    const part = own.get(quest.address) ?? { numbers: new Map<number, string>(), isReward: false };
    if (step !== null) part.numbers.set(...step);
    part.isReward ||= isReward;
    own.set(quest.address, part);
    parts.set(href, own);
  };
  type At = readonly [number, string] | null;
  const cast = (page: CastLink | null, at: At) => add(castUrl(page), at);
  const place = (link: PlaceLink | null, at: At) => add(link && `/places/${link.address}`, at);
  const item = (link: Link | null, at: At, isReward = false) =>
    // Nearly every quest pays money, and its page can't list them all.
    add(
      link?.address == null || items.get(link.address)?.type === "Money"
        ? null
        : `/items/${link.address}`,
      at,
      isReward,
    );
  const notes = (all: readonly QuestNote[]) => {
    for (const { pages } of all) for (const page of pages) cast(page, null);
  };
  const rewards = (all: readonly QuestReward[]) => {
    for (const reward of all) item(reward.item, null, true);
  };
  const options = (all: readonly QuestOption[], at: At): void => {
    for (const option of all) {
      for (const way of option.ways) {
        place(way.place, at);
        for (const page of way.pages) cast(page, at);
        for (const { items } of way.conditions) for (const one of items) item(one, at);
      }
      notes([...option.outcome, ...option.changes]);
      rewards(option.rewards);
      for (const step of option.steps) walk(step, at);
    }
  };
  function walk(step: QuestStep, at: At): void {
    for (const { page } of step.people) cast(page, at);
    for (const { item: needed, from } of step.items) {
      item(needed, at);
      for (const page of from) cast(page, at);
    }
    for (const { items } of step.conditions) for (const one of items) item(one, at);
    place(step.place, at);
    notes(step.hints);
    options(step.choice?.options ?? [], at);
    for (const other of [...step.instead, ...step.anyOf]) walk(other, at);
  }
  for (const { page, place: spot } of quest.starts) {
    cast(page, null);
    place(spot, null);
  }
  for (const [index, step] of quest.steps.entries()) walk(step, [index + 1, step.title]);
  options(quest.early, null);
  notes([...quest.needs, ...quest.closes, ...quest.changes]);
  rewards(quest.rewards);
  for (const { people, place: spot, rewards: paid } of quest.afterwards) {
    for (const { page } of people) cast(page, null);
    place(spot, null);
    rewards(paid);
  }
}
for (const quest of allQuests.values()) partsOf(quest);

/** The quests that lead to a page, by the name of the quest, without those that the page tells of already. */
export function questPartsAt(href: string, known: ReadonlySet<string>): QuestPart[] {
  return [...(parts.get(href) ?? [])]
    .flatMap(([address, { numbers, isReward }]) => {
      const { name } = allQuests.get(address)!;
      const url = questUrlAt(address);
      const steps = [...numbers].toSorted(([a], [b]) => a - b);
      const [first] = steps;
      const text =
        // The guide counts its steps in another way, and must not give an ending away.
        !quests.has(address)
          ? PART
          : first === undefined
            ? isReward
              ? "A reward of the quest"
              : PART
            : steps.length === 1
              ? `Step ${first[0]}: ${first[1]}`
              : steps.length > MOST_STEPS
                ? PART
                : `Steps ${listed(steps.map(([number]) => `${number}`))}`;
      const look = questLook(name, href);
      return known.has(name) || !url || url.startsWith(`${href}#`)
        ? []
        : [{ name, href: url, text, ...(look ? { look } : {}) }];
    })
    .toSorted((a, b) => a.name.localeCompare(b.name, "en"));
}
const listed = (all: readonly string[]) => `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
