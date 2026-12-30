import { getContext, onMount, setContext } from "svelte";
import type { Attachment } from "svelte/attachments";
import { toMap } from "./mapover.ts";
import { toRow } from "./torow.ts";

/** A row, a card or a step that a map shows, by the id of its element. */
interface Tied {
  readonly id: string;
  /** Where it is. One without any has no way to the map. A mark of the world map is a spot itself. */
  readonly spots?: readonly unknown[];
}
interface Options<T extends Tied> {
  /** All of them, also those that get their marks only when a reader asks for them. */
  rows: () => readonly T[];
  /** What a press on a row does, where that isn't to move the map beside the list. */
  onShow?: (row: T) => void;
}

/**
 * Ties the rows of a page to the marks on its map. Pointing at a row or reaching it with the keyboard lights its marks,
 * pointing at a mark lights its rows, and a press on either chooses it on both sides.
 */
export class MapTie<T extends Tied> {
  /** The row that the map shows. */
  chosen = $state<string>();
  /** The rows under the mouse, whether that is in the list or on the map. */
  #hovered = $state.raw<readonly string[]>([]);
  /** The row with the focus of the keyboard. */
  #focused = $state.raw<readonly string[]>([]);
  /** The rows that a reader points at. The mouse can rest beside all of them while the keyboard goes through the list. */
  readonly pointed = $derived(this.#hovered.length > 0 ? this.#hovered : this.#focused);
  /** Whether scripts run. Until then the buttons only keep their room. */
  isReady = $state(false);
  /** Whether the browser can't draw the map. No row then leads to it. */
  isLost = $state(false);
  /** The map, which moves to the marks of a row. */
  map: { go: (row: T) => void } | undefined;

  readonly #options: Options<T>;
  readonly #rows = $derived.by((): ReadonlyMap<string, T> => {
    const tied = this.#options.rows().filter(({ spots }) => spots?.length !== 0);
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- nothing changes it, a new one takes its place
    return new Map(tied.map((row) => [row.id, row]));
  });
  /** The chosen one with all that the page says of it. */
  readonly row = $derived(this.chosen === undefined ? undefined : this.#rows.get(this.chosen));
  /** The elements of the rows. A mark in a row can be a row of its own. */
  readonly #elements = new WeakMap<Element, readonly string[]>();
  /** Whether the mouse is in the list. What it points at on the map is for the map to say. */
  #isInList = false;

  constructor(options: Options<T>) {
    this.#options = options;
    onMount(() => {
      this.isReady = true;
      return this.#listen();
    });
  }

  find = (id: string): T | undefined => this.#rows.get(id);
  has = (id: string): boolean => !this.isLost && this.#rows.has(id);
  isPointed = (ids: readonly string[]): boolean => ids.some((id) => this.pointed.includes(id));

  /** Shows a row on the map, or takes that back. */
  show = (id: string): void => {
    const { onShow } = this.#options;
    if (onShow) return onShow(this.#rows.get(id)!);
    this.chosen = this.chosen === id ? undefined : id;
    const { row } = this;
    if (row) void toMap().then(() => this.map?.go(row));
  };
  /** The reader has chosen a mark, or pressed beside all of them. */
  pick(id: string | undefined): void {
    this.chosen = id;
    void toRow(id);
  }
  /** The reader points at a mark, which can stand for several rows. */
  point(ids: readonly string[]): void {
    this.#isInList = false;
    this.#hover(ids);
  }
  #hover(ids: readonly string[]) {
    // The mouse says so with every move.
    if (`${ids}` !== `${this.#hovered}`) this.#hovered = ids;
  }

  /** Makes an element the row of these ids. */
  readonly on =
    (ids: readonly string[]): Attachment =>
    (element) => {
      this.#elements.set(element, ids);
      return () => this.#elements.delete(element);
    };
  /** The closest row around an element that the map can show. */
  #rowAt(target: EventTarget | null): { element: Element; ids: readonly string[] } | undefined {
    for (let part = target instanceof Element ? target : null; part; part = part.parentElement) {
      const ids = this.#elements.get(part)?.filter(this.has);
      if (ids && ids.length > 0) return { element: part, ids };
    }
    return undefined;
  }
  /** One set of listeners serves all rows. */
  #listen() {
    const enter = (target: EventTarget | null) => {
      const ids = this.#rowAt(target)?.ids;
      if (!ids && !this.#isInList) return;
      this.#isInList = ids !== undefined;
      this.#hover(ids ?? []);
    };
    const over = ({ target, pointerType }: PointerEvent) => pointerType !== "touch" && enter(target); // prettier-ignore
    // The mouse can leave the window from a row.
    const out = ({ relatedTarget }: PointerEvent) => relatedTarget === null && enter(null);
    const focus = ({ target }: FocusEvent) => {
      if (!(target instanceof Element) || !target.matches(":focus-visible")) return;
      this.#focused = idsAt(target);
      // The mouse still lies where it was.
      if (this.#focused.length > 0) this.#hover([]);
    };
    const idsAt = (target: EventTarget | null) =>
      target instanceof Element && target.matches(":focus-visible") ? (this.#rowAt(target)?.ids ?? []) : []; // prettier-ignore
    // A browser says so in the middle of a change of the page when that takes the row away. Nothing may change then.
    const blur = () => queueMicrotask(() => (this.#focused = idsAt(document.activeElement)));
    /**
     * A press anywhere on a row shows it. Not one on something that answers itself or after marking words, and not one by a
     * finger, which may have missed a link.
     */
    const press = ({ target }: MouseEvent) => {
      const row = this.#rowAt(target);
      if (!row || !matchMedia("(hover: hover)").matches || getSelection()?.toString()) return;
      // A fold in the row is for itself. The row can also stand in a fold.
      const own = (target as Element).closest("a, button, details, label, input");
      if (own && row.element.contains(own)) return;
      this.show(row.ids[0]!);
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", out);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", blur);
    document.addEventListener("click", press);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", blur);
      document.removeEventListener("click", press);
    };
  }
}

const TIE = Symbol("the rows of a page and its map");
/** Call it in the component of a page with a map. Its lists and its map then know each other. */
export const tieMap = <T extends Tied>(options: Options<T>): MapTie<T> =>
  setContext(TIE, new MapTie(options));
/** Undefined on a page without a map. */
export const mapTie = <T extends Tied = Tied>() => getContext<MapTie<T> | undefined>(TIE);
