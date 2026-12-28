import { getContext, setContext } from "svelte";
import type { MenuArt } from "../menu.ts";

/** A part of a long page, whose heading stays below the header while the reader is in it. */
export interface HeldPart {
  id: string;
  name: string;
  /** What stands for it in the overview and beside its heading. */
  art?: MenuArt;
  /** Its number on the map beside the text. */
  number?: number | undefined;
}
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
  /** What a screen reader hears at the button of a heading. */
  readonly label: string;
  constructor(parts: () => readonly HeldPart[], label: string) {
    this.parts = parts;
    this.label = label;
  }
}
const HELD = Symbol("the parts whose headings stay in view");
/** Call it in the component of a page. Every `Part` below that is in the list then keeps its heading in view. */
export function holdHeadings(parts: () => readonly HeldPart[], label: string): Held {
  return setContext(HELD, new Held(parts, label));
}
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
