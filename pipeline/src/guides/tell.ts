import type {
  GuideFact,
  GuidePart,
  GuideText,
  QuestGuide,
  QuestStep,
  Spot,
} from "../publish/document.ts";
import { capitalized, slug } from "../publish/text.ts";
import type { Names } from "./names.ts";
import { type Guide, type GuideBlock, GuideError, type GuideItem, type Passage } from "./parse.ts";
import type { GuideSources } from "./sources.ts";

/** The point below the role of a creature that says what a fight does to the quest. */
const FIGHT = "Fight";

type Link = (passage: Passage) => GuideText;

/** Turns a written text into what its page shows. It stops when a decision and the endings don't fit. */
export function tellGuide(
  file: string,
  guide: Guide,
  names: Names,
  sources: GuideSources,
  tasks: readonly QuestStep[],
): QuestGuide {
  const stop = (line: number, problem: string): never => {
    throw new GuideError(file, line, problem);
  };
  const known = (guide.endings?.items ?? []).map(({ title, line }) =>
    title === null ? stop(line, "an ending needs a name") : title,
  );
  const idOf = (ending: string): string =>
    guide.endings?.items.find(({ title }) => title === ending)?.id ?? slug(ending);
  /** In the order of the endings. */
  const sorted = (endings: Iterable<string>) => {
    const own = new Set(endings);
    return known.filter((name) => own.has(name));
  };

  const factOf = (item: GuideItem, link: Link): GuideFact[] =>
    item.passages.map((passage, index) => {
      const [, label = null, text = passage.text] =
        index > 0 ? [] : (/^([^:."]{1,24}): (.+)$/.exec(passage.text) ?? []);
      return { label, value: link({ ...passage, text: capitalized(text) }) };
    });

  /** The endings of a point, as it says itself or as those below it say. Null when nobody says. */
  const endingsOf = (item: GuideItem): readonly string[] | null => {
    const { title, endings, items, line } = item;
    for (const name of endings ?? [])
      if (!known.includes(name)) stop(line, `there is no ending "${name}"`);
    if (endings !== null) return sorted(endings);
    if (title !== null && known.includes(title)) return [title];
    const below = items.filter((one) => !one.isFolded).flatMap((one) => endingsOf(one) ?? []);
    return below.length === 0 ? null : sorted(below);
  };

  const within = (item: GuideItem, own: readonly string[], all: readonly string[]) => {
    const other = own.find((name) => !all.includes(name));
    return other === undefined
      ? own
      : stop(item.line, `it leads to "${other}", which the step around it doesn't`);
  };

  /** Where a task of the journal is, as the page of the quest without a text shows it. */
  const spotsOf = (title: string, line: number): readonly Spot[] => {
    const spots = tasks.find((one) => one.title === title)?.spots ?? [];
    return spots.length > 0 ? spots : stop(line, `the quest has no step "${title}" with a spot`);
  };

  const partOf = (item: GuideItem, endings: readonly string[], link: Link): GuidePart => {
    const { title, line, passages, facts } = item;
    const items = item.items.filter((one) => !one.isFolded);
    // A sentence behind a name stands on a line of its own.
    const name = title === null ? null : { mark: null, text: title };
    // An ending keeps the name that the table gives it.
    const titled =
      name && (known.includes(name.text) ? { ...name, links: [] } : link({ ...name, facts: [] }));
    const texts = passages.map((one) => link({ ...one, text: capitalized(one.text) }));
    const task = /^step (.+)$/.exec(item.at ?? "")?.[1];
    // Where someone stood in the game, when the export only knows what lies around it.
    const [x, y, z] = /^-?[\d.]+,/.test(item.at ?? "") ? item.at!.split(",").map(Number) : [];
    const given =
      task !== undefined
        ? spotsOf(task, line)
        : x !== undefined && y !== undefined && z !== undefined
          ? [{ map: "world" as const, x, y, z }]
          : undefined;
    const plain = {
      id: item.id,
      alt: item.alt,
      path: item.path,
      title: titled,
      isOptional: item.isOptional,
      losesQuest: item.losesQuest,
      isBug: item.isBug,
      gets: item.gets.map((address) => (names.has(`items/${address}`) ? address : stop(line, `there is no item "${address}"`))), // prettier-ignore
      endings: endings.map(idOf),
      texts,
      picture: item.picture,
      at: given === undefined ? item.at : null,
      spots:
        given ??
        [...facts, ...passages.flatMap((one) => one.facts)]
          .flatMap(({ where, value }): Spot[] => {
            const spot = where === null ? null : sources.spotAt(where, value);
            return spot === null ? [] : [spot];
          })
          .slice(0, 1),
    };
    // A name links where a reader sees it first, so what is folded comes after the points.
    const foldsOf = () =>
      item.items.filter((one) => one.isFolded).map((one) => partOf(one, endings, link));
    const named = items.filter((one) => one.title !== null).length;
    if (named > 0 && named < items.length)
      stop(line, "some of the points below it have a name and some have none");
    const isNumbered = items.some((one) => one.isNumbered);
    if (named > 0 && isNumbered)
      return {
        ...plain,
        below: "steps",
        isNumbered,
        parts: stepsOf(items, endings, link),
        folds: foldsOf(),
      };
    const own = items.map(endingsOf);
    const isDecision = own.some((one) => one !== null);
    const parts = items.map((one, index) => {
      if (isDecision && own[index] === null)
        stop(one.line, "nobody says to which endings this leads");
      return partOf(one, within(one, own[index] ?? endings, endings), link);
    });
    return { ...plain, below: isDecision ? "decision" : named > 0 ? "ways" : "points", isNumbered, parts, folds: foldsOf() }; // prettier-ignore
  };

  /** A step belongs to the same endings as the one before it, unless it says something else. */
  const stepsOf = (items: readonly GuideItem[], all: readonly string[], link: Link | null) => {
    let left = all;
    return items.map((item) => {
      if (item.title === null) stop(item.line, "a step needs a title");
      left = item.endings === null ? left : within(item, endingsOf(item)!, all);
      return partOf(item, left, link ?? names.linker(guide));
    });
  };
  const steps = stepsOf(guide.way.items, known, null);
  const isTold = (part: GuidePart, id: string): boolean =>
    part.parts.some(
      (one) => (part.below === "decision" && one.endings.includes(id)) || isTold(one, id),
    );
  for (const { title, line } of guide.endings?.items ?? [])
    if (!steps.some((step) => isTold(step, idOf(title!))))
      stop(line, `"${guide.way.title}" doesn't say how to get "${title}"`);
  const block = (one: GuideBlock | null) => one ?? { passages: [], items: [], after: [] };
  const shared = [
    ...block(guide.rewards).passages.map((one, index) =>
      index > 0 ? one : { ...one, text: `You get ${one.text}` },
    ),
    ...block(guide.endings).after,
  ];
  const passageOf = ({ line, passages }: GuideItem) => {
    const [passage, ...others] = passages;
    if (passage === undefined || others.length > 0) return stop(line, "a role is one passage");
    return names.linker(guide)(passage);
  };
  const roleOf = (item: GuideItem) => {
    const { line, title, items } = item;
    if (title === null || !names.has(title)) return stop(line, `there is no page "${title}"`);
    const [fight, ...others] = items;
    if (others.length > 0 || (fight && fight.title !== FIGHT))
      return stop(items.at(-1)!.line, `below a role only "${FIGHT}" can stand, once`);
    // The other pages have no place for it, and nobody would notice that it is missing.
    if (fight && !title.startsWith("creatures/"))
      return stop(fight.line, `only the page of a creature shows "${FIGHT}"`);
    return { page: title, text: passageOf(item), fight: fight ? passageOf(fight) : null };
  };
  const intro = names.linker(guide);
  return {
    banner: guide.banner,
    roles: block(guide.roles).items.map(roleOf),
    intro: guide.intro.map(intro),
    glance: block(guide.glance).items.flatMap((item) => factOf(item, names.linker(guide))),
    endings: (guide.endings?.items ?? []).map(({ title, items }) => ({
      id: idOf(title!),
      name: title!,
      facts: items.flatMap((item) => factOf(item, names.linker(guide))),
      services: [],
    })),
    shared: shared.map(names.linker(guide)),
    changes: block(guide.changes)
      .items.flatMap(({ passages }) => passages)
      .map(names.linker(guide)),
    steps,
    problems: block(guide.problems).items.map((item) => partOf(item, known, names.linker(guide))),
  };
}
