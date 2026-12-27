import { creation } from "./character/creation.server.ts";
import type {
  CastLink,
  GuideFact,
  GuideLink,
  GuidePart,
  GuideText,
  QuestDocument,
  QuestGuide,
} from "../../../../pipeline/src/publish/document.ts";
import { stillOf } from "#lib/map/still.ts";
import { castUrl } from "./cast.server.ts";
import { creatures, people, places, worldMap } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { insidesOf, onWorld, spotsAt } from "./insides.server.ts";
import { linked, type Piece } from "./links.ts";
import { slug } from "./marks.ts";
import { photosOf, questPhoto, type PhotoKind } from "./photos.server.ts";
import type { Photo } from "./photos.ts";
import { questUrlAt } from "./questlinks.server.ts";
import type { Row } from "./rows.ts";
import { marksOf, whenOf } from "./track.ts";
import { placePath } from "./placelinks.ts";

export interface WayText {
  /** The words in front of a warning, such as "No way back". */
  mark: string | null;
  pieces: Piece[];
}
export interface WayPart {
  title: Piece[];
  /** The title without links, for the map and for screen readers. */
  name: string;
  isOptional: boolean;
  endings: readonly string[];
  below: GuidePart["below"];
  isNumbered: boolean;
  texts: WayText[];
  parts: WayPart[];
  picture?: Photo & { alt: string };
  /** Its own address on the page. */
  id: string | null;
  /** Such as `3a` for one of the ways within a step, when the map shows where they are. */
  label: string | null;
  path: [x: number, y: number][];
  /** What only some readers need. */
  folds: WayPart[];
  spots: Row["spots"];
}
export interface EndingRow {
  id: string;
  name: string;
  /** One for each column of the table. */
  cells: (Piece[] | null)[];
}

const urlOf = ({ item, place, cast, spell, quest }: GuideLink): string | undefined =>
  item?.address
    ? `/items/${item.address}`
    : place
      ? placePath(place)
      : cast
        ? castUrl(cast)
        : spell
          ? `/spells/${spell.address}`
          : quest
            ? questUrlAt(quest.address)
            : undefined;

const traitsIn = (text: string) =>
  creation.traits
    .map(({ name, address }) => ({ name: `${name} trait`, href: `/traits#${address}` }))
    .filter(({ name }) => text.includes(name));

function piecesOf({ text, links }: GuideText): Piece[] {
  const faction = / reputation with (?:the )?([\p{L}' ]+?)(?:$|[,.]| and )/u.exec(text)?.[1] ?? "";
  const href = factionNamed(faction)?.href;
  return linked(text, [
    ...links.flatMap((link) => {
      const url = urlOf(link);
      return url ? [{ name: link.text, href: url }] : [];
    }),
    ...(href ? [{ name: faction, href }] : []),
    ...traitsIn(text),
  ]);
}

/** The folder of the documents that a path begins with. */
const KINDS: Record<string, PhotoKind> = {
  people: "person",
  creatures: "creature",
  places: "place",
  items: "item",
};

/** The first page that a title leads to and that is somewhere. */
function pathOf(title: GuideText | null): string | null {
  for (const { place, cast } of title?.links ?? []) {
    if (place) return `places/${place.address}`;
    if (cast && castUrl(cast)) return `${folderOf(cast)}/${cast.address}`;
  }
  return null;
}
const folderOf = ({ kind }: CastLink) => (kind === "person" ? "people" : "creatures");

function spotsOf(path: string): Row["spots"] {
  const [folder, address = ""] = path.split("/");
  if (folder === "places") {
    const found = places.outdoors.find((place) => place.address === address);
    if (found) return onWorld([found.centre], address);
    return onWorld([], address);
  }
  const someone = folder === "people" ? people.get(address) : creatures.get(address);
  if (!someone) throw new Error(`the walkthrough of a quest shows the spot of ${path}, which has no page`); // prettier-ignore
  const [home] = someone.places;
  return home ? onWorld(home.spots, home.place.address).slice(0, 1) : [];
}

const isSomewhere = ({ spots, parts }: WayPart): boolean =>
  spots.length > 0 || parts.some(isSomewhere);

/** The ids that the page itself uses for its parts. */
const OWN_IDS = [
  "map",
  "cast",
  "creatures",
  "endings",
  "steps",
  "problems",
  "changes",
  "achievements",
];
/**
 * Gives an address to every part that has a title, so that the search and other pages can lead to it. A part with the
 * name of an ending has none, because the ending has it.
 */
function idsOf({ endings, steps, problems }: QuestGuide) {
  const used = new Set([...OWN_IDS, ...endings.flatMap(({ id, name }) => [id, slug(name)])]);
  const reserve = ({ id, parts, folds }: GuidePart): void => {
    if (id !== null) used.add(id);
    for (const part of [...parts, ...folds]) reserve(part);
  };
  for (const part of [...steps, ...problems]) reserve(part);
  return ({ id, title }: GuidePart): string | null => {
    const own = title === null ? "" : slug(title.text);
    if (id !== null || own === "" || used.has(own)) return id;
    used.add(own);
    return own;
  };
}

/** The interior in which the game marks these spots for a task of the quest. */
const interiorOf = ({ steps }: QuestDocument, [first]: GuidePart["spots"]): string =>
  steps
    .flatMap((step) => [step, ...step.anyOf])
    .find(({ spots }) => spots.some(({ x, z }) => x === first?.x && z === first.z))?.place
    ?.address ?? "";

function partsOf(
  quest: QuestDocument,
  all: readonly GuidePart[],
  top: Photo | undefined,
  idOf: ReturnType<typeof idsOf>,
): WayPart[] {
  const { address } = quest;
  /** No picture stands on the page twice, also not the one at its top. */
  const shown = new Set([top?.src]);
  const photoAt = (path: string): Photo | undefined => {
    const [folder = "", name = "", file] = path.split("/");
    if (folder === "quests") return questPhoto(name, file ?? "");
    const kind = KINDS[folder];
    if (kind === undefined)
      throw new Error(`the quest ${address} names no kind of picture: ${path}`);
    const { scene, cutout } = photosOf(kind, name);
    return scene ?? (kind === "item" ? cutout : undefined);
  };
  const partOf = (part: GuidePart, isBranch: boolean, step: string | null): WayPart => {
    const own = pathOf(part.title);
    // The view of a place doesn't show what a player does there, so only a text can choose one.
    const path = part.picture ?? (isBranch || own?.startsWith("places/") ? null : own);
    const found = path === null || path === "none" ? undefined : photoAt(path);
    const picture = found && !shown.has(found.src) ? found : undefined;
    shown.add(picture?.src);
    const spot = part.at ?? own;
    const spots = part.spots.length > 0 ? spotsAt(part.spots, interiorOf(quest, part.spots)) : isBranch && !part.at ? [] : spot === null ? [] : spotsOf(spot); // prettier-ignore
    const parts = part.parts.map((one) => partOf(one, part.below !== "steps", null));
    const areLettered = step !== null && part.below !== "steps" && parts.some(isSomewhere);
    return {
      id: idOf(part),
      label: null,
      path: part.path.map(({ x, y }): [number, number] => [x, y]),
      folds: part.folds.map((one) => partOf(one, true, null)),
      title: part.title === null ? [] : piecesOf(part.title),
      name: part.title?.text ?? "",
      isOptional: part.isOptional,
      endings: part.endings,
      below: part.below,
      isNumbered: part.isNumbered,
      texts: part.texts.map((text) => ({ mark: text.mark, pieces: piecesOf(text) })),
      ...(picture ? { picture: { ...picture, alt: part.alt ?? "" } } : {}),
      spots,
      parts: areLettered
        ? parts.map((one, index) => ({ ...one, label: `${step}${"abcdefgh".charAt(index)}` }))
        : parts,
    };
  };
  return all.map((part, index) => partOf(part, false, `${index + 1}`));
}

const rowOf = ({ label, value }: GuideFact) => ({ label, pieces: piecesOf(value) });

/** The endings as a table: a column for each label that one of them has. */
function endingsOf({ endings }: QuestGuide): { columns: string[]; rows: EndingRow[] } {
  const columns = [
    ...new Set(endings.flatMap(({ facts }) => facts.map(({ label }) => label ?? ""))),
  ];
  return {
    columns,
    rows: endings.map(({ id, name, facts }) => ({
      id,
      name,
      cells: columns.map((column) => {
        const fact = facts.find(({ label }) => (label ?? "") === column);
        return fact === undefined ? null : piecesOf(fact.value);
      }),
    })),
  };
}

const allOf = (parts: readonly WayPart[]): WayPart[] =>
  parts.flatMap((part) => [part, ...allOf(part.parts)]);

/** Everything that the page shows of a written text, below the picture at its top. */
export function guideOf(quest: QuestDocument, top: Photo | undefined) {
  const { guide, leadsTo } = quest;
  if (guide === null) return undefined;
  const idOf = idsOf(guide);
  const steps = partsOf(quest, guide.steps, top, idOf);
  const { dots, ways } = marksOf(steps, guide.endings.map(({ id }) => id), undefined); // prettier-ignore
  return {
    intro: guide.intro.map(piecesOf),
    glance: [
      ...guide.glance.map(rowOf),
      ...(leadsTo.length === 0
        ? []
        : [
            {
              label: "Leads to",
              pieces: leadsTo.flatMap(({ quest }, index): Piece[] => [
                ...(index === 0 ? [] : [{ text: index === leadsTo.length - 1 ? " and " : ", " }]),
                { text: quest.name, href: questUrlAt(quest.address)! },
              ]),
            },
          ]),
    ],
    endings: endingsOf(guide),
    shared: guide.shared.map(piecesOf),
    /** Around every spot, so that the still map keeps its place when a reader chooses an ending. */
    ground: stillOf(worldMap, [...dots.flatMap(({ inside, ...dot }) => (inside ? onWorld([], inside).map(({ x, z }) => ({ x, y: z })) : [dot])), ...ways.flatMap(({ points }) => points.map(([x, y]) => ({ x, y })))]), // prettier-ignore
    when: whenOf(steps),
    changes: guide.changes.map(piecesOf),
    steps,
    insides: insidesOf(allOf(steps)),
    problems: guide.problems.map((part) => ({
      id: idOf(part),
      name: part.title?.text ?? "",
      texts: part.texts.map((text) => ({ mark: text.mark, pieces: piecesOf(text) })),
    })),
  };
}
export type WayGuide = NonNullable<ReturnType<typeof guideOf>>;
