<script lang="ts">
  import type { LoreTextsView } from "./lore.ts";
  import LoreExchange from "./LoreExchange.svelte";
  import LorePost from "./LorePost.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";

  /** What everybody says, then what is left to notice and what the developers wrote. */
  const {
    exchanges,
    clues,
    post,
    level = "h2",
  }: LoreTextsView & { level?: "h2" | "h3" } = $props();
</script>

<div class="exchanges">
  {#each exchanges as voices, at (at)}<LoreExchange {voices} />{/each}
</div>
{#if clues.length > 0 || post}
  <div class="more" class:both={clues.length > 0 && post}>
    {#if clues.length > 0}
      <div>
        <Part title="Clues" {level}>
          <ul>
            {#each clues as pieces, at (at)}<li><Pieces {pieces} isRow /></li>{/each}
          </ul>
        </Part>
      </div>
    {/if}
    {#if post}
      <div><Part title="From the developers" {level}><LorePost {...post} /></Part></div>
    {/if}
  </div>
{/if}

<style>
  .exchanges {
    display: grid;
    gap: var(--space-part);
  }
  .more {
    display: grid;
    gap: var(--space-5);
    margin-top: var(--space-part);
  }
  .more ul {
    display: grid;
    gap: var(--space-3);
    max-width: var(--reading);
  }
  @media (min-width: 62.01rem) {
    .both {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
