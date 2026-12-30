<script lang="ts">
  import type { Snippet } from "svelte";
  import { unconfirmedPath } from "#lib/site.ts";
  import Icon from "./Icon.svelte";
  import type { Look } from "./photos.ts";
  import { UNCONFIRMED_HINT } from "./words.ts";

  interface Props {
    /** Such as `16 more` or `3 unconfirmed`. */
    title: string;
    /** Whether it holds what nobody has confirmed. The word then leads to what it means. */
    isUnconfirmed?: boolean;
    open?: boolean;
    /** How many rows it holds, where it holds rows. One or two stand open, because a fold is as high as they are. */
    count?: number | undefined;
    /** As a line of a row, which has its own name. */
    isLine?: boolean;
    /** What some of its rows are about, so that a reader sees it before they open the fold. */
    looks?: readonly Look[];
    /** What stands behind the title, such as the quest that the fold gives away. */
    note?: string;
    children: Snippet;
  }
  const {
    title,
    isUnconfirmed = false,
    open = false,
    count,
    isLine = false,
    looks = [],
    note,
    children,
  }: Props = $props();
</script>

{#snippet inside()}
  <summary title={isUnconfirmed ? UNCONFIRMED_HINT : undefined}>
    {#if looks.length > 0}
      <span class="looks">
        {#each looks as look, at (at)}<Icon {look} size={22} />{/each}
      </span>
    {/if}{#if note}<span>{title}<small>{note}</small></span>{:else}{title}{/if}
  </summary>
  <div>
    <!-- A summary opens the fold, so its own words can't be a link. -->
    {#if isUnconfirmed}<p class="why">
        <a href={unconfirmedPath}>What "unconfirmed" means</a>
      </p>{/if}
    {@render children()}
  </div>
{/snippet}

<!-- With `open` as a value, Svelte would undo what the reader did before the scripts ran. -->
{#if count !== undefined && count < 3}
  <!-- What nobody has confirmed gets no mark on the map before a reader asks for it. -->
  <div class="few" data-open={isUnconfirmed ? undefined : ""}>
    {#if isUnconfirmed}<p><a href={unconfirmedPath} title={UNCONFIRMED_HINT}>{title}</a></p>{/if}
    {@render children()}
  </div>
{:else if open}
  <details open class:line={isLine} class:pictured={looks.length > 0}>
    {@render inside()}
  </details>
{:else}
  <details class:line={isLine} class:pictured={looks.length > 0}>
    {@render inside()}
  </details>
{/if}

<style>
  details {
    margin-top: var(--space-1);
  }
  /* The same colour, weight and arrow as the folds of the quest guide. */
  summary {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: fit-content;
    min-height: 2.75rem;
    color: var(--link);
    font-weight: 800;
    list-style: none;
    cursor: pointer;
    transition: color var(--quick);
  }
  /* The area for a finger is higher than the line. */
  .line {
    margin-block: -0.625rem;
  }
  .line > summary {
    color: var(--ink-soft);
    min-height: 0;
    padding-block: var(--space-2);
    font-size: var(--text-small);
    font-weight: 400;
    line-height: 1.3;
  }
  /* Its pictures are as high as the area for a finger, so they need the room. */
  .line.pictured {
    margin-block: 0;
  }
  .line[open] {
    margin-bottom: 0;
  }
  .looks {
    display: flex;
  }
  /* They overlap a little, as the things of one pile. */
  .looks > :global(* + *) {
    margin-left: -0.375rem;
  }
  summary small {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
  }
  /* The arrow belongs to the title and not between it and the line below. */
  summary:has(small) {
    align-items: start;
  }
  summary:has(small)::after {
    margin-top: var(--space-2);
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary:hover {
    color: var(--beam);
  }
  summary::after {
    content: "";
    flex: none;
    width: 0.6rem;
    height: 0.6rem;
    border: solid currentColor;
    border-width: 0 2.5px 2.5px 0;
    rotate: 45deg;
    translate: 0 -0.15rem;
  }
  [open] > summary::after {
    rotate: 225deg;
    translate: 0 0.15rem;
  }
  details > div {
    padding: var(--space-1) 0 var(--space-2);
  }
  .why {
    font-size: var(--text-small);
  }
  .few a {
    color: inherit;
  }
  .few > p {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font-weight: 800;
  }
  @media (prefers-reduced-motion: no-preference) {
    summary::after {
      transition:
        rotate var(--calm) var(--ease),
        translate var(--calm) var(--ease);
    }
  }
</style>
