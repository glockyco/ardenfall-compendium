<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import type { Piece } from "./links.ts";
  import { isFigure, isView, type Look } from "./photos.ts";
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
    unit?: string | undefined;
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
    /** Whether the picture is as high as several lines. */
    isTall?: boolean;
    /** Tells that the row has the mouse or the focus, or that it lost it. */
    onPoint?: ((isPointed: boolean) => void) | undefined;
    children?: Snippet | undefined;
  }
  const {
    id,
    name,
    href,
    many,
    value,
    unit,
    lines = [],
    tags = [],
    look,
    heading,
    isChosen = false,
    mark,
    isTall = false,
    onPoint,
    children,
  }: Props = $props();
  const isLed = $derived(mark !== undefined || look !== undefined);
  const isPlace = $derived(isView(look));
  const isPicture = $derived(isPlace || isFigure(look));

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
  class:thing={look !== undefined}
  class:rich={children}
  class:tall={isTall}
  class:place={isPlace}
  class:pictured={isPicture}
  onclick={press}
  onpointerenter={() => onPoint?.(true)}
  onpointerleave={() => onPoint?.(false)}
  onfocusin={() => onPoint?.(true)}
  onfocusout={() => onPoint?.(false)}
>
  {#if isLed}
    <div class="lead">
      {#if isPicture}
        <Icon {look} size={isPlace ? 42 : 32} />
        {#if mark}<div class="corner">{@render mark()}</div>{/if}
      {:else if mark}{@render mark()}
      {:else}<Icon {look} size={32} />{/if}
    </div>
  {/if}
  <div class="text">
    <div class="head">
      <svelte:element this={heading ?? "p"} class="name">
        <span class="words">
          {#if href}<a {href}>{name}</a>{:else}{name}{/if}
          {#if many}<small>({many})</small>{/if}
        </span>
        {#if children}{@render marks()}{/if}
      </svelte:element>
      {#if value}
        <p class="value">
          {value}{#if unit}<small>&nbsp;{unit}</small>{/if}
        </p>
      {/if}
    </div>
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
    padding: 0.5rem 0;
    line-height: 1.3;
  }
  .led {
    grid-template-columns: var(--lead, 2.5rem) minmax(0, 1fr);
  }
  .thing {
    grid-template-columns: 3.5rem minmax(0, 1fr);
  }
  /* A symbol stands in the middle of the room that a picture takes. */
  .thing > .lead {
    width: 3rem;
    justify-items: center;
  }
  .tall {
    grid-template-columns: 4.25rem minmax(0, 1fr);
  }
  .place {
    grid-template-columns: 5rem minmax(0, 1fr);
    align-items: center;
  }
  .pictured > .lead > :global(*),
  .corner {
    grid-area: 1 / 1;
  }
  .corner {
    display: grid;
    place-self: end;
    /* A position would hold the outline of the button, which runs around the row. */
    z-index: 1;
    margin: 0 -0.5rem -0.25rem 0;
  }
  .corner :global(svg) {
    width: 1.25rem;
    height: 1.25rem;
  }
  /* A row with facts of its own keeps apart from the next one. */
  .rich {
    padding: 0.75rem 0;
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
    justify-items: start;
  }
  .lead > :global(:is(img, svg)) {
    margin: -0.125rem 0;
    object-fit: contain;
  }
  .text > :global(p) {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  /* The price stands beside the name, and what follows has the whole width. */
  .head {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .name {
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
    gap: 0.25rem 0.375rem;
    margin-top: 0.25rem;
  }
  /* What a row says in several lines belongs to its name, and so does what sets it apart. */
  .name .tags {
    display: inline-flex;
    margin: 0 0 0 0.375rem;
    vertical-align: middle;
  }
</style>
