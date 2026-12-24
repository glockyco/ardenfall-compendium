<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import type { Piece } from "./links.ts";
  import type { Photo } from "./photos.ts";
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
    icon?: string | undefined;
    picture?: Photo | undefined;
    /** For a row with several lines of its own, a heading that screen readers can jump to. */
    heading?: "h3" | "h4" | undefined;
    /** The map shows it. */
    isChosen?: boolean;
    /** What stands before the name in place of a picture: the mark on the map. */
    mark?: Snippet | undefined;
    /** Whether the picture is as high as several lines. */
    isTall?: boolean;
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
    icon,
    picture,
    heading,
    isChosen = false,
    mark,
    isTall = false,
    children,
  }: Props = $props();
  /** An empty icon keeps the room of one, so that all names of a list stand in one line. */
  const isLed = $derived([mark, icon, picture].some((each) => each !== undefined));
</script>

<li
  {id}
  class:chosen={isChosen}
  class:led={isLed}
  class:valued={value}
  class:rich={children}
  class:tall={isTall}
>
  {#if isLed}
    <div class="lead">
      {#if mark}{@render mark()}
      {:else if picture}
        <img
          src={picture.src}
          srcset={picture.srcset}
          sizes="2.75rem"
          width="44"
          height="44"
          alt=""
          loading="lazy"
        />
      {:else}<Icon src={icon} size={32} />{/if}
    </div>
  {/if}
  <div class="text">
    <svelte:element this={heading ?? "p"} class="name">
      <span class="words">
        {#if href}<a {href}>{name}</a>{:else}{name}{/if}
        {#if many}<small>({many})</small>{/if}
      </span>
    </svelte:element>
    {#each lines as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
    {@render children?.()}
    {#if tags.length > 0}
      <p class="tags">
        {#each tags as { text, isCrime } (text)}<Tag {text} {isCrime} />{/each}
      </p>
    {/if}
  </div>
  {#if value}
    <p class="value">
      {value}{#if unit}<small>&nbsp;{unit}</small>{/if}
    </p>
  {/if}
</li>

<style>
  li {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-content: start;
    column-gap: 0;
    /* Two areas next to each other never touch. */
    margin-block: 1px;
    padding: 0.5rem 0;
    line-height: 1.3;
  }
  .led {
    grid-template-columns: 2.5rem minmax(0, 1fr) auto;
  }
  .tall {
    grid-template-columns: 4.25rem minmax(0, 1fr) auto;
  }
  .tall > .lead {
    align-self: center;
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
  li:has(.lead :global(button:is(:hover, :focus-visible)))::before {
    background: var(--panel);
  }
  li:is(.chosen, .chosen:has(.lead :global(button)))::before {
    background: var(--lit);
  }
  /* The button of the mark covers the row, and the links of the row stand above it. */
  .lead :global(button)::after {
    content: "";
    position: absolute;
    inset: 0 -0.75rem;
  }
  .lead :global(button:focus-visible) {
    outline: none;
  }
  .lead :global(button:focus-visible)::after {
    outline: 3px solid var(--beam);
    outline-offset: -3px;
  }
  .text :global(a) {
    position: relative;
    z-index: 1;
  }
  /* A finger that misses a link shouldn't jump to the map. */
  @media (hover: none) {
    .lead :global(button)::after {
      pointer-events: none;
    }
  }
  .lead {
    display: grid;
    align-content: start;
    justify-items: start;
  }
  .lead > :global(img) {
    margin: -0.125rem 0;
    object-fit: contain;
  }
  .text > :global(p) {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .text > .name {
    color: var(--ink);
    font:
      800 var(--text) / 1.3 "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
  /* Dots lead from the name to its value, as in a price list. */
  .valued .name {
    display: flex;
    align-items: baseline;
    gap: 0.4rem;
  }
  .valued .name::after {
    content: "";
    flex: 1;
    min-width: 1rem;
    border-bottom: 2px dotted var(--line-control);
    opacity: 0.6;
    translate: 0 -0.25rem;
  }
  small {
    color: var(--ink-soft);
    font-size: 1em;
    font-weight: 400;
  }
  .value {
    padding-left: 0.4rem;
    font-weight: 800;
    white-space: nowrap;
  }
  .value small {
    color: inherit;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.375rem;
    margin-top: 0.25rem;
  }
</style>
