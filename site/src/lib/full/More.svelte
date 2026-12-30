<script lang="ts">
  import type { Snippet } from "svelte";
  import { unconfirmedPath } from "#lib/site.ts";
  import { UNCONFIRMED_HINT } from "./words.ts";

  interface Props {
    /** Such as `16 more` or `3 unconfirmed`. */
    title: string;
    /** Whether it holds what nobody has confirmed. The word then leads to what it means. */
    isUnconfirmed?: boolean;
    open?: boolean;
    /** How many rows it holds, where it holds rows. One or two stand open, because a fold is as high as they are. */
    count?: number;
    /** As a line of a row, which has its own name. */
    isLine?: boolean;
    children: Snippet;
  }
  const {
    title,
    isUnconfirmed = false,
    open = false,
    count,
    isLine = false,
    children,
  }: Props = $props();
</script>

{#snippet inside()}
  <summary title={isUnconfirmed ? UNCONFIRMED_HINT : undefined}>{title}</summary>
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
  <details open class:line={isLine}>
    {@render inside()}
  </details>
{:else}
  <details class:line={isLine}>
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
  .line[open] {
    margin-bottom: 0;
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
