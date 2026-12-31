<script lang="ts">
  import type { Home } from "./itemsources.ts";
  import { ended } from "./links.ts";
  import More from "./More.svelte";
  import Pieces from "./Pieces.svelte";

  /** The places where someone leaves an item, the best one first, each with its chance on the right. */
  const { homes }: { homes: readonly Home[] } = $props();
  const FEW = 5;
  // A fold that would hide a single place is as high as the place.
  const first = $derived(homes.length <= FEW + 1 ? homes : homes.slice(0, FEW));
</script>

{#snippet list(some: readonly Home[])}
  <ul>
    {#each some as { name, href, many, value, notes }, at (at)}
      <li>
        <p>
          <a {href}>{name}</a>{many ? ` (${many})` : ""}
        </p>
        {#if value}<p class="value">{value}</p>{/if}
        {#if notes.length > 0}<p class="note"><Pieces pieces={ended(notes)} /></p>{/if}
      </li>
    {/each}
  </ul>
{/snippet}

{@render list(first)}
{#if homes.length > first.length}
  <More title="Show all {homes.length} places" isLine>{@render list(homes.slice(FEW))}</More>
{/if}

<style>
  ul {
    margin-top: var(--space-1);
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: baseline;
    column-gap: var(--space-3);
    padding-block: var(--space-1);
    font: var(--font-small);
  }
  li + li,
  ul:not(:first-child) li {
    border-top: 1px solid var(--line);
  }
  .value {
    color: var(--ink);
    font: var(--font-label);
  }
  .note {
    grid-column: 1 / -1;
    color: var(--ink-soft);
  }
</style>
