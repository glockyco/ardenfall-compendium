import type { CardItem } from "./cards.ts";
import type { Photo } from "./photos.ts";

/** What a reader can leave out the rest for, by the kind of what a picture is mostly about. */
export const choices = [
  { id: "places", title: "Places" },
  { id: "interiors", title: "Caves" },
  { id: "creatures", title: "Creatures" },
  { id: "people", title: "People" },
] as const;
/** What the address says after a reader chose a kind or the map, such as `?show=people&view=map`. */
export const queryOf = (show: string, isMap = false) => {
  const query = new URLSearchParams({ ...(show && { show }), ...(isMap && { view: "map" }) });
  return query.size > 0 ? `?${query}` : "";
};
/** The same the other way around. Nothing for `show` are all kinds. */
export function choiceIn(text: string): { show: string; isMap: boolean } {
  const query = new URLSearchParams(text);
  const asked = query.get("show");
  return {
    show: choices.find(({ id }) => id === asked)?.id ?? "",
    isMap: query.get("view") === "map",
  };
}

/** A picture on the page of all, which is also a mark on the map there. */
export interface GalleryCard extends CardItem {
  id: string;
  picture: Photo;
  spots: { x: number; y: number; z: number }[];
  /** The ground that the camera saw, for the map. */
  round: { x: number; z: number }[];
}
export interface GalleryRegion {
  id: string;
  title: string;
  href: string;
  pictures: GalleryCard[];
}

/** How many of twelve columns each picture of a line takes, and how wide the line is for its height. */
interface Line {
  spans: readonly number[];
  shape: number;
}
const single: Line = { spans: [12], shape: 2.5 };
const pair: Line = { spans: [6, 6], shape: 3.5 };
const lines: readonly Line[] = [
  { spans: [7, 5], shape: 3 },
  { spans: [3, 6, 3], shape: 3.5 },
  { spans: [4, 4, 4], shape: 5 },
  { spans: [5, 7], shape: 3 },
];
export interface Hung<T> {
  one: T;
  span: number;
  shape: number;
  /** Whether it takes the whole width of a phone, where the others stand in pairs. */
  isWhole: boolean;
}

/**
 * Hangs pictures in lines of different heights. The first one has a line of its own, and a picture of someone rather
 * takes a narrow frame than a view does.
 */
export function hang<T extends { kind: string }>(pictures: readonly T[], isLed = true): Hung<T>[] {
  const isNarrow = ({ kind }: T) => kind === "people" || kind === "creatures";
  const left = [...pictures];
  const hung: Omit<Hung<T>, "isWhole">[] = [];
  const add = ({ spans, shape }: Line) => {
    const some = left.splice(0, spans.length);
    // Views first, for the widest frames of the line.
    const sorted = some.toSorted((a, b) => Number(isNarrow(a)) - Number(isNarrow(b)));
    const frames = spans.map((span, at) => ({ span, at })).toSorted((a, b) => b.span - a.span);
    const line = frames.map(({ span, at }, rank) => ({ one: sorted[rank]!, span, shape, at }));
    for (const { at: _, ...each } of line.toSorted((a, b) => a.at - b.at)) hung.push(each);
  };
  if (isLed) add(single);
  for (let turn = 0; left.length > 0; turn++) {
    const next = lines[turn % lines.length]!;
    // Nothing stays over that would stand alone in the last line.
    if (left.length === 1) add(single);
    else if (left.length === 2) add(pair);
    else if (left.length === 4 || left.length < next.spans.length) add(lines[0]!);
    else if (left.length - next.spans.length === 1)
      add(next.spans.length === 3 ? lines[0]! : lines[2]!);
    else add(next);
  }
  // On a phone each group of five begins with a whole one, and the last one never stands beside an empty place.
  return hung.map((each, at) => ({
    ...each,
    isWhole:
      at % 5 === 0 ||
      (at === hung.length - 1 && at % 5 === 1) ||
      (at === hung.length - 1 && at % 5 === 3),
  }));
}
