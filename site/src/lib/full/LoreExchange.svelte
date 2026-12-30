<script lang="ts">
  import type { LoreVoiceView } from "./lore.ts";
  import LoreVoice from "./LoreVoice.svelte";

  /** Two who answer each other, or one alone. */
  const { voices }: { voices: readonly LoreVoiceView[] } = $props();
</script>

<ul class:alone={voices.length === 1}>
  {#each voices as voice, at (at)}<LoreVoice {...voice} isAnswer={at === 1} />{/each}
</ul>

<style>
  ul {
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  /* One voice stands in the middle of the row, so that nobody looks for an answer beside it. */
  .alone {
    grid-template-columns: minmax(0, 46rem);
    justify-content: center;
  }
  @media (min-width: 62.01rem) {
    ul:not(.alone) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
