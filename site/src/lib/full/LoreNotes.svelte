<script lang="ts">
  import type { LoreLink } from "./lore.ts";
  import LoreNote from "./LoreNote.svelte";

  /** The questions about what a page is about. */
  const { notes }: { notes: readonly LoreLink[] } = $props();
</script>

{#if notes.length > 0}
  <div>
    {#each notes as one (one.href)}<LoreNote {...one} />{/each}
  </div>
{/if}

<style>
  div {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 32rem));
    gap: var(--space-3);
    margin-top: var(--space-3);
  }
</style>
