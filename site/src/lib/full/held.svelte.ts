import { getContext, setContext } from "svelte";
import type { MenuArt } from "../menu.ts";
import type { Look } from "./photos.ts";

/** A part of a page, for the links to it. */
export interface HeldPart {
  id: string;
  title: string;
  /** What stands for it beside its heading and in the overview. */
  art?: MenuArt;
  /** Its number on the map beside the text. */
  number?: number | undefined;
  /** How the place looks that it is about. */
  look?: Look | undefined;
}
/** A page with as many parts is long. */
export const MANY = 6;
/** The id of the window that lists the parts. A page has one. */
export const OVERVIEW = "overview";

class Held {
  /** The part whose heading stands below the header now. */
  current = $state<string>();
  /** The part that the overview marks. A short last part never reaches the header. */
  read = $state<string>();
  /** The part that the reader has all but left at the end of the page. Its heading stays no longer. */
  past = $state<string>();
  readonly parts: () => readonly HeldPart[];
  constructor(parts: () => readonly HeldPart[]) {
    this.parts = parts;
  }
}
const HELD = Symbol("the parts whose headings stay in view");
/** `Page` calls it. Every `Part` in it that is in the list then keeps its heading below the header while it is read. */
export const holdHeadings = (parts: () => readonly HeldPart[]): Held =>
  setContext(HELD, new Held(parts));
export const heldHeadings = () => getContext<Held | undefined>(HELD);

/** The last part once a page can't scroll any further, or the one that the address names there. */
export function endOf(ids: readonly string[]): string | undefined {
  if (scrollY === 0 || innerHeight + scrollY < document.documentElement.scrollHeight - 2)
    return undefined;
  const shown = ids.filter(
    (id) => document.getElementById(id)!.getBoundingClientRect().top < innerHeight - 64,
  );
  return shown.find((id) => id === location.hash.slice(1)) ?? shown.at(-1);
}
