<script lang="ts">
  import type { Snippet } from "svelte";
  import { askedText } from "./character/selling.ts";
  import Icon from "./Icon.svelte";
  import type { Find } from "./itemsources.ts";
  import { ended, type Piece } from "./links.ts";
  import { mapTie } from "./maptie.svelte.ts";
  import type { Look } from "./photos.ts";
  import Pieces from "./Pieces.svelte";
  import Show from "./Show.svelte";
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
    /** Whether the face is large enough to recognize someone by it, where readers look for people. */
    isFace?: boolean;
    /** For a row with several lines of its own, a heading that screen readers can jump to. */
    heading?: "h3" | "h4" | undefined;
    /** The ids of its marks, where a map has several for one row. */
    marks?: readonly string[] | undefined;
    /** What the button for the map calls it, such as `step 3`, where its name is what someone does. */
    called?: string | undefined;
    /** What stands before the name: the mark on the map. On the picture of a place or of someone it takes a corner. */
    mark?: Snippet | undefined;
    /** For a name that shows the row on the map instead of leading to a page. It needs no other button for that. */
    onPick?: (() => void) | undefined;
    children?: Snippet | undefined;
    /** What belongs to the row and stands below its lines, such as a list of places. */
    below?: Snippet | undefined;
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
    isFace = false,
    heading,
    marks = id === undefined ? [] : [id],
    called = name,
    mark,
    onPick,
    children,
    below,
  }: Props = $props();
  /** The symbol in a round of 68 px. */
  const FACE = 68 / 1.5;
  const value = $derived(asks ? askedText(asks) : given);
  /** Only then may the unit stand below its value, after the name has taken all the lines it can. */
  const isChance = $derived(unit?.startsWith("chance"));
  const isLed = $derived(mark !== undefined || look !== undefined);
  const tie = mapTie();
  /** The mark that the map goes to. */
  const spot = $derived(marks.find((each) => tie?.has(each)));
</script>

<li
  {id}
  class:chosen={tie?.chosen !== undefined && marks.includes(tie.chosen)}
  class:pointed={tie?.isPointed(marks)}
  class:led={isLed}
  class:face={isFace}
  class:rich={children}
  class:pictured={look !== undefined && mark}
  class:placed={spot}
  {@attach tie?.on(marks)}
>
  {#if isLed}
    <div class="lead">
      {#if look !== undefined}<Icon {look} size={isFace ? FACE : 29} hasShoulders={isFace} />{/if}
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
        {#if children}{@render told()}{/if}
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
    {#each lines as pieces, at (at)}<p><Pieces pieces={ended(pieces)} /></p>{/each}
    {@render children?.()}
    {#if !children}{@render told()}{/if}
    {@render below?.()}
  </div>
  {#if spot && !onPick}<div class="show"><Show id={spot} name={called} /></div>{/if}
</li>

{#snippet told()}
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
  }
  .name .link {
    min-height: 0;
    text-align: left;
  }
  .led {
    /* Every picture, face and mark has the same room, so that all names of a page stand in one line. */
    grid-template-columns: 2.75rem minmax(0, 1fr);
    column-gap: var(--space-2);
  }
  .face {
    grid-template-columns: 4.25rem minmax(0, 1fr);
    column-gap: var(--space-3);
    padding-block: var(--space-1);
  }
  /* The mark lies in the corner of its picture and ends with it, so it can't reach the text beside it. */
  .pictured > .lead > :global(*) {
    grid-area: 1 / 1;
  }
  .pictured > .lead > :global(svg) {
    z-index: 1;
    place-self: end;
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
  .pointed::before {
    background: var(--panel);
  }
  .chosen::before {
    background: var(--lit);
  }
  @media (hover: hover) {
    .placed {
      cursor: pointer;
    }
  }
  /*
   * The way to the map stands at the right edge of every row. A row without one leaves its room empty, so that the
   * values of a list end on one line.
   */
  :global(ul:has(> li > .show)) > li {
    padding-right: 3.125rem;
  }
  .show {
    position: absolute;
    top: 0.1875rem;
    right: 0;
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
    font: var(--font-small);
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
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 var(--space-3);
  }
  /* The name takes several lines before the value has to go below it. */
  .head > .name {
    flex: 1 1 min-content;
  }
  .chance {
    display: grid;
    /* A long unit wraps before the name does. */
    grid-template-columns: minmax(min-content, 1fr) fit-content(50%);
  }
  .find {
    display: grid;
    /* A long unit wraps before the words do. */
    grid-template-columns: minmax(min-content, 1fr) fit-content(40%);
    gap: var(--space-3);
    font: var(--font-small);
  }
  .find > p:first-child {
    color: var(--ink-soft);
  }
  .name {
    text-wrap: balance;
    color: var(--ink);
    font: var(--font-name);
  }
  small {
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .value {
    text-align: right;
    font: var(--font-name);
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
