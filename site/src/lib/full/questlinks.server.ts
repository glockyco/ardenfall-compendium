import { isDemo } from "#lib/build.ts";
import { itemUrl } from "./itemlinks.server.ts";
import type {
  CastLink,
  Link,
  PlaceLink,
  GuideLink,
  GuidePart,
  GuideText,
  QuestDocument,
  QuestNote,
  QuestOption,
  QuestReward,
  QuestStep,
} from "../../../../pipeline/src/publish/document.ts";
import { castUrl } from "./cast.server.ts";
import { items, quests, questUrlAt } from "./documents.server.ts";
import { piecesOf } from "./guidetext.server.ts";
import { linked, type Piece, textOf } from "./links.ts";
import { slug } from "./marks.ts";
import { photosOf } from "./photos.server.ts";
import { figureOf, type Look, viewOf } from "./photos.ts";
import { placePath } from "./placelinks.ts";

/**
 * What a player sees at the start of a quest, which stands for it in every list: who starts it, or else the place.
 * On the page of `besides` it is the place, because their own picture says nothing there.
 */
export function questLook(name: string, besides?: string): Look | undefined {
  const [start] = quests.get(slug(name))?.starts ?? [];
  if (!start) return undefined;
  const { page, place } = start;
  const figure =
    page && castUrl(page) !== besides
      ? figureOf(page.kind, photosOf(page.kind, page.address).cutout)
      : undefined;
  return figure ?? viewOf(photosOf("place", place.address).scene);
}

interface Named {
  name: string;
  href: string;
}
/** A quest whose page leads to another page, with the part that one has in it. */
interface QuestPart {
  name: string;
  href: string;
  /** Such as `Step 3: Find the well`, or what the written text says of its role. An ending stays untold. */
  text: string;
  /** What the text names. */
  named: Named[];
  /** The same with links. */
  pieces: Piece[];
  look?: Look;
}

/** What is said of a part when no single step says more. */
export const PART = "Appears in the quest";
/** So many numbers still say something. */
const MOST_STEPS = 4;

/** The parts by the address of the page that a quest leads to. */
const parts = new Map<string, Map<string, { numbers: Map<number, string>; isReward: boolean }>>();

/** Everyone and everything with a page in a quest, by its address. */
const namesIn = new Map<string, Named[]>();

function partsOf(quest: QuestDocument): void {
  const names = new Map<string, Named>();
  const name = (name: string, href: string | undefined) => {
    if (href) names.set(name, { name, href });
  };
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
  const cast = (page: CastLink | null, at: At) => {
    if (page) name(page.name, castUrl(page));
    add(castUrl(page), at);
  };
  const place = (link: PlaceLink | null, at: At) => {
    if (link) name(link.name, placePath(link));
    add(link && `/places/${link.address}`, at);
  };
  const item = (link: Link | null, at: At, isReward = false) => {
    if (link?.address) name(link.name, itemUrl(link));
    // Nearly every quest pays money, and its page can't list them all.
    add(
      link?.address == null || items.get(link.address)?.type === "Money"
        ? null
        : `/items/${link.address}`,
      at,
      isReward,
    );
  };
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
  const { guide } = quest;
  // A written text counts its own steps.
  for (const [index, step] of quest.steps.entries())
    walk(step, guide === null ? [index + 1, step.title] : null);
  if (guide !== null) {
    const link = (one: GuideLink, at: At) => {
      item(one.item, at);
      place(one.place, at);
      cast(one.cast, at);
      add(one.spell && `/spells/${one.spell.address}`, at);
    };
    const told = (part: GuidePart, at: At): void => {
      for (const text of [part.title, ...part.texts])
        for (const one of text?.links ?? []) link(one, at);
      // The documents of the Demo are older and don't have it.
      for (const got of part.gets ?? []) add(`/items/${got}`, at);
      for (const one of part.parts) told(one, at);
      // Whom an outcome names has no part in the step.
      for (const one of part.folds) told(one, one.title?.text === "Outcome" ? null : at);
    };
    const facts = [...guide.glance, ...guide.endings.flatMap((ending) => ending.facts)];
    for (const text of [
      ...guide.intro,
      ...guide.shared,
      ...guide.changes,
      ...facts.map(({ value }) => value),
    ])
      for (const one of text.links) link(one, null);
    for (const [index, step] of guide.steps.entries()) told(step, [index + 1, step.title!.text]);
    for (const problem of guide.problems) told(problem, null);
  }
  options(quest.early, null);
  notes([...quest.needs, ...quest.closes, ...quest.changes]);
  rewards(quest.rewards);
  for (const { people, place: spot, rewards: paid } of quest.afterwards) {
    for (const { page } of people) cast(page, null);
    place(spot, null);
    rewards(paid);
  }
  namesIn.set(quest.address, [...names.values()]);
}
for (const quest of quests.values()) partsOf(quest);

/** Everyone whom the page of a quest names in sight, by the address of the quest. */
const inSight = new Map(
  [...quests.values()].map(({ address, guide, starts }) => {
    const textsIn = ({ title, texts, below, parts }: GuidePart): (GuideText | null)[] => [
      title,
      ...texts,
      ...(below === "decision" ? [] : parts.flatMap(textsIn)),
    ];
    const texts = guide ? [...guide.intro, ...guide.glance.map(({ value }) => value), ...guide.steps.flatMap(textsIn), ...guide.problems.map(({ title }) => title)] : []; // prettier-ignore
    const named = texts.flatMap((text) => text?.links.flatMap(({ cast }) => cast ?? []) ?? []);
    const pages = [...starts.map(({ page }) => page), ...named];
    return [address, guide && new Set(pages.map(castUrl))] as const;
  }),
);
/**
 * Whether the page of a quest names someone before a reader asks for more. Whom only its choices or its folds name
 * can be the answer to what the quest asks. A quest without a written text keeps nobody back.
 */
export const isInSight = (quest: string, page: CastLink): boolean =>
  isAddressInSight(quest, castUrl(page));
const isAddressInSight = (quest: string, href: string | undefined): boolean =>
  inSight.get(quest)?.has(href) ?? true;

/**
 * What the written text of a quest says of a page. Undefined when it says nothing, so that the quest does. The texts of
 * the Demo tell all roles, and there a page without one has no part.
 */
function roleIn({ guide }: QuestDocument, href: string): Piece[] | null | undefined {
  const role = guide?.roles.find(({ page }) => `/${page}` === href);
  if (role) return piecesOf(role.text);
  return isDemo && guide !== null && guide.roles.length > 0 ? null : undefined;
}

/** The quests in whose texts a page has a role, with that role. */
export const rolesOf = (href: string): Map<string, Piece[]> =>
  new Map(
    [...quests.values()].flatMap((quest) => {
      const role = roleIn(quest, href);
      return role ? [[quest.name, role] as const] : [];
    }),
  );

/** What a fight against them does to the quests, as the written texts say. */
export const fightsAt = (href: string): Piece[][] =>
  [...quests.values()].flatMap(({ guide }) =>
    (guide?.roles ?? []).flatMap(({ page, fight }) =>
      fight && `/${page}` === href ? [piecesOf(fight)] : [],
    ),
  );

/**
 * The quests that lead to a page, by the name of the quest, without those that the page tells of already. Where the
 * text of a quest tells the roles, whoever has none only stands in its way and needs no row.
 */
export function questPartsAt(href: string, known: ReadonlySet<string>): QuestPart[] {
  return [...(parts.get(href) ?? [])]
    .flatMap(([address, { numbers, isReward }]) => {
      const quest = quests.get(address)!;
      const { name } = quest;
      const role = roleIn(quest, href);
      if (role === null && !isReward) return [];
      const url = questUrlAt(address);
      // The step would say on the page of a thief that the quest looks for one.
      const isKept = /^\/(?:people|creatures)\//.test(href) && !isAddressInSight(address, href);
      const steps = isKept ? [] : [...numbers].toSorted(([a], [b]) => a - b);
      const [first] = steps;
      const text = role
        ? textOf(role)
        : first === undefined || role === null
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
        : [
            {
              name,
              href: url,
              text,
              named: namesIn.get(address)!,
              pieces: role ?? linked(text, namesIn.get(address)!),
              ...(look ? { look } : {}),
            },
          ];
    })
    .toSorted((a, b) => a.name.localeCompare(b.name, "en"));
}
const listed = (all: readonly string[]) => `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
