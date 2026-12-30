<script lang="ts">
  import type { Snippet } from "svelte";
  import { askedText } from "./character/selling.ts";
  import Icon from "./Icon.svelte";
  import type { Find } from "./itemsources.ts";
  import type { Piece } from "./links.ts";
  import type { Look } from "./photos.ts";
  import Pieces from "./Pieces.svelte";
  import Tag from "./Tag.svelte";

  interface Props {
    id?: string | undefined;
    name: string;
    href?: string | undefined;
    /** How many there are, such as `2 to 3`. */
    many?: string | null | undefined;
    /** A price or a chance, which stands on the right. */
    value?: string | null | undefined;
    /** The values of the things that a price is for. The price of the reader's character stands in place of `value`. */
    asks?: readonly number[] | undefined;
    unit?: string | undefined;
    /** Several things to search in the place, each with its own chance on the right. */
    finds?: readonly Find[] | undefined;
    lines?: readonly (readonly Piece[])[];
    /** In a word or two what sets it apart. A crime is red. */
    tags?: readonly { text: string; isCrime?: boolean }[];
    /** The item that the row is about. An empty one keeps its room, so that all names stand in one line. */
    look?: Look | undefined;
    /** For a row with several lines of its own, a heading that screen readers can jump to. */
    heading?: "h3" | "h4" | undefined;
    /** The map shows it. */
    isChosen?: boolean;
    /** What stands before the name: the mark on the map. On the picture of a place or of someone it takes a corner. */
    mark?: Snippet | undefined;
    /** For a name that shows something here instead of leading to a page. */
    onPick?: (() => void) | undefined;
    /** Tells that the row has the mouse or the focus, or that it lost it. */
    onPoint?: ((isPointed: boolean) => void) | undefined;
    children?: Snippet | undefined;
  }
  const {
    id,
    name,
    href,
    many,
    value: given,
    asks,
    unit,
    finds = [],
    lines = [],
    tags = [],
    look,
    heading,
    isChosen = false,
    mark,
    onPick,
    onPoint,
    children,
  }: Props = $props();
  const value = $derived(asks ? askedText(asks) : given);
  /** Only then may the unit stand below its value, after the name has taken all the lines it can. */
  const isChance = $derived(unit?.startsWith("chance"));
  const isLed = $derived(mark !== undefined || look !== undefined);

  /**
   * A click on a row presses the button of its mark. Not one on a link or after marking words, and not one by a
   * finger, which may have missed a link.
   */
  function press(event: MouseEvent & { currentTarget: HTMLElement }) {
    // A fold inside the row is for itself. The row can also stand in a fold.
    const inner = (event.target as Element).closest("a, button, details");
    if ((inner && event.currentTarget.contains(inner)) || getSelection()?.toString()) return;
    if (matchMedia("(hover: hover)").matches)
      event.currentTarget.querySelector<HTMLElement>(".lead button")?.click();
  }
</script>

<!-- The keyboard has the button itself. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<li
  {id}
  class:chosen={isChosen}
  class:led={isLed}
  class:rich={children}
  class:pictured={look !== undefined && mark}
  onclick={press}
  onpointerenter={() => onPoint?.(true)}
  onpointerleave={() => onPoint?.(false)}
  onfocusin={() => onPoint?.(true)}
  onfocusout={() => onPoint?.(false)}
>
  {#if isLed}
    <div class="lead">
      {#if look !== undefined}<Icon {look} size={29} />{/if}
      {@render mark?.()}
    </div>
  {/if}
  <div class="text">
    <div class="head" class:chance={isChance}>
      <svelte:element this={heading ?? "p"} class="name">
        <span class="words">
          {#if href}<a {href}>{name}</a>{:else if onPick}<button
              type="button"
              class="link"
              onclick={onPick}
            >
              {name}
            </button>{:else}{name}{/if}
          {#if many}<small>({many})</small>{/if}
        </span>
        {#if children}{@render marks()}{/if}
      </svelte:element>
      {#if value}
        <p class="value">
          {value}{#if unit}<small>{isChance ? " " : "\u00a0"}{unit}</small>{/if}
        </p>
      {/if}
    </div>
    {#each finds as { what, value, unit, takes, isTheft }, at (at)}
      <div class="find">
        <p>
          {what}{#if takes.length > 0}. <Pieces pieces={takes} />{/if}
          {#if isTheft}<Tag text="Theft" isCrime />{/if}
        </p>
        {#if value}<p class="value">
            {value}{unit ? " " : ""}<small>{unit}</small>
          </p>{/if}
      </div>
    {/each}
    {#each lines as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
    {@render children?.()}
    {#if !children}{@render marks()}{/if}
  </div>
</li>

{#snippet marks()}
  {#if tags.length > 0}
    <span class="tags">
      {#each tags as { text, isCrime } (text)}<Tag {text} {isCrime} />{/each}
    </span>
  {/if}
{/snippet}

<style>
  li {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    /* Two areas next to each other never touch. */
    margin-block: 1px;
    padding: var(--space-2) 0;
    line-height: 1.3;
  }
  .name .link {
    min-height: 0;
    font-weight: inherit;
    text-align: left;
  }
  .led {
    /* Every picture, face and mark has the same room, so that all names of a page stand in one line. */
    grid-template-columns: 2.75rem minmax(0, 1fr);
    column-gap: var(--space-2);
  }
  .lead :global(button) {
    margin: calc(-1 * var(--space-2)) 0;
  }
  /*
   * The mark lies in the corner of its picture and ends with it, so it can't reach the text beside it. Its button
   * covers the whole picture. It has no position, because that would hold the outline, which runs around the row.
   */
  .pictured > .lead > :global(*) {
    grid-area: 1 / 1;
  }
  .pictured > .lead > :global(button) {
    z-index: 1;
    place-items: end;
    align-self: stretch;
    width: 2.75rem;
    height: auto;
    min-height: 100%;
    margin: 0;
  }
  .pictured > .lead > :global(svg) {
    z-index: 1;
    place-self: end;
  }
  .pictured > .lead > :global(svg),
  .pictured > .lead > :global(button svg) {
    width: 1.25rem;
    height: 1.25rem;
    margin: 0;
  }
  /* A row with facts of its own keeps apart from the next one. */
  .rich {
    padding: var(--space-2) 0;
  }
  /* The area of a chosen row reaches beyond what it holds by the same measure on every row. */
  li::before {
    content: "";
    position: absolute;
    inset: 0 -0.75rem;
    z-index: -1;
    clip-path: var(--chipped);
    transition: background var(--quick);
  }
  li:has(.lead :global(button:focus-visible))::before {
    background: var(--panel);
  }
  @media (hover: hover) {
    li:hover:has(.lead :global(button))::before {
      background: var(--panel);
    }
    li:has(.lead :global(button)) {
      cursor: pointer;
    }
  }
  li:is(.chosen, .chosen:hover:has(.lead :global(button)))::before {
    background: var(--lit);
  }
  .lead :global(button:focus-visible) {
    outline: none;
  }
  /* The outline runs around the whole row, which the button stands for. */
  .lead :global(button:focus-visible)::after {
    content: "";
    position: absolute;
    inset: 0 -0.75rem;
    pointer-events: none;
    outline: 3px solid var(--beam);
    outline-offset: -3px;
  }
  .lead {
    display: grid;
    align-content: start;
    justify-items: center;
  }
  .lead > :global(:is(img, svg)) {
    margin: -0.125rem 0;
    object-fit: contain;
  }
  /* A name alone stands in the middle of its picture. */
  .led > .text {
    align-self: center;
  }
  .text > :global(p) {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  /* The first line belongs to the name. Each fact after it stands apart, so that it can't pass for the next line of
     the one above. */
  .text > :global(p + p),
  .text > .find,
  .text > .find + :global(p) {
    margin-top: var(--space-1);
  }
  /* The price stands beside the name, and what follows has the whole width. */
  .head {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .chance {
    display: grid;
    /* A long unit wraps before the name does. */
    grid-template-columns: minmax(min-content, 1fr) fit-content(50%);
  }
  .find {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-3);
    font-size: var(--text-small);
  }
  .find > p:first-child {
    color: var(--ink-soft);
  }
  .name {
    text-wrap: balance;
    color: var(--ink);
    font:
      800 var(--text) / 1.3 "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
  small {
    color: var(--ink-soft);
    font-size: 1em;
    font-weight: 400;
  }
  .value {
    text-align: right;
    font-weight: 800;
    white-space: nowrap;
  }
  /* A price stays in one line. Words about a chance may need two. */
  .value small {
    white-space: normal;
    color: inherit;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-top: var(--space-1);
  }
  /* What a row says in several lines belongs to its name, and so does what sets it apart. */
  .name:has(.tags) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--space-1);
  }
  .name .tags {
    margin: 0;
  }
</style>
