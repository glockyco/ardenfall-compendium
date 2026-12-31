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

  /** Neighbours with the same notes, which then stand once above them. */
  function blocksOf(some: readonly Home[]): Home[][] {
    const blocks: Home[][] = [];
    let last: string | undefined;
    for (const home of some) {
      const notes = JSON.stringify(home.notes);
      if (home.notes.length > 0 && notes === last) blocks.at(-1)!.push(home);
      else blocks.push([home]);
      last = notes;
    }
    return blocks;
  }
</script>

{#snippet row({ name, href, many, value, notes }: Home, isNoted: boolean)}
  <li>
    <p>
      <a {href}>{name}</a>{many ? ` (${many})` : ""}
    </p>
    {#if value}<p class="value">{value}</p>{/if}
    {#if isNoted && notes.length > 0}<p class="note"><Pieces pieces={ended(notes)} /></p>{/if}
  </li>
{/snippet}

{#snippet list(some: readonly Home[])}
  <ul class="blocks">
    {#each blocksOf(some) as block, at (at)}
      {@const [only, ...others] = block}
      {#if others.length === 0}
        {@render row(only!, true)}
      {:else}
        <li class="block">
          <p class="note"><Pieces pieces={ended(only!.notes)} /></p>
          <ul>
            {#each block as home, place (place)}{@render row(home, false)}{/each}
          </ul>
        </li>
      {/if}
    {/each}
  </ul>
{/snippet}

{@render list(first)}
{#if homes.length > first.length}
  <More title="Show all {homes.length} places" isLine>{@render list(homes.slice(FEW))}</More>
{/if}

<style>
  .blocks {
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
  .block {
    display: block;
  }
  .blocks > li + li,
  .blocks:not(:first-child) > li {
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
