import type { View } from "#lib/map/camera.ts";

/** What a reader looks for on the map: the sources of an item, the steps of a quest, an interior, or the marks of one name. */
export type Wish =
  | { item: string }
  /** The steps of a quest. */
  | { quest: string }
  | { inside: string }
  /** The name of a region, which the map moves to. */
  | { region: string }
  /** On the world map, or in an interior. */
  | { marks: string; within?: string };

/** What the address of the map asks for, so that a copied one shows the same. */
interface Asked {
  /** The address of an interior. */
  within: string | undefined;
  /** Without one, the map chooses it. */
  floor: number | undefined;
  /** The kinds of marks, once the reader has chosen some. */
  shown: string[] | undefined;
  /** Whether unconfirmed marks show, when that isn't what the map does by itself. */
  unsure: boolean | undefined;
  /** What the reader looks for. */
  wish: Wish | undefined;
  /** The part of the map, once the reader has moved it. */
  view: View | undefined;
  mark: string | undefined;
  /** The way by which the reader came into the interior, by the id of its mark in there. */
  from: string | undefined;
}

export function readAddress(href: string): Asked {
  const { searchParams } = new URL(href);
  const text = (name: string) => searchParams.get(name) ?? undefined;
  const numbers = text("at")?.split(",").map(Number);
  const [within, item, quest, marks, unsure] = [text("inside"), text("item"), text("quest"), text("find"), text("unconfirmed")]; // prettier-ignore
  return {
    within,
    floor: text("floor") === undefined ? undefined : Number(text("floor")),
    shown: text("show")?.split(","),
    unsure: unsure === undefined ? undefined : unsure === "1",
    wish: item
      ? { item }
      : quest
        ? { quest }
        : marks
          ? { marks, ...(within ? { within } : {}) }
          : undefined,
    view:
      numbers?.length === 3 && numbers.every(Number.isFinite)
        ? { x: numbers[0]!, y: numbers[1]!, zoom: numbers[2]! }
        : undefined,
    mark: text("mark"),
    from: text("from"),
  };
}

/** What to load for a wish whose marks aren't those of the map, as it stands in the address: `item=torch`. */
export const askedFor = (
  wish: Wish | undefined,
): { list: string; address: string; query: string } | undefined =>
  wish && "item" in wish
    ? { list: "items", address: wish.item, query: `item=${wish.item}` }
    : wish && "quest" in wish
      ? { list: "quests", address: wish.quest, query: `quest=${wish.quest}` }
      : undefined;

/** The query for what the map shows. Empty for the first view of the world. */
export function addressOf({ within, floor, shown, unsure, wish, view, mark, from }: Asked): string {
  const parts: string[] = [];
  if (within) parts.push(`inside=${within}`);
  if (from) parts.push(`from=${from}`);
  // The way in can lie on a lower floor, which the map then shows by itself.
  if (floor !== undefined && (floor > 0 || from)) parts.push(`floor=${floor}`);
  if (shown) parts.push(`show=${shown.join(",")}`);
  if (unsure !== undefined) parts.push(`unconfirmed=${Number(unsure)}`);
  if (wish && "item" in wish) parts.push(`item=${wish.item}`);
  if (wish && "quest" in wish) parts.push(`quest=${wish.quest}`);
  if (wish && "marks" in wish) parts.push(`find=${wish.marks}`);
  if (view) {
    const spot = [view.x, view.y].map((metres) => Number(metres.toFixed(1)));
    parts.push(`at=${spot.join(",")},${view.zoom.toFixed(2)}`);
  }
  if (mark) parts.push(`mark=${mark}`);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}
