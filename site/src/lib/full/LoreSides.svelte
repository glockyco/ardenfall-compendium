<script lang="ts">
  import type { LoreSideView } from "./lore.ts";
  import LoreVoice from "./LoreVoice.svelte";
  import Part from "./Part.svelte";

  /** The answers beside each other, each with everyone who gives it. A single answer has its voices beside each other. */
  const { sides, level = "h2" }: { sides: readonly LoreSideView[]; level?: "h2" | "h3" } = $props();
</script>

<div class="sides" class:alone={sides.length === 1 && sides[0]!.voices.length > 1}>
  {#each sides as { title, voices } (title)}
    <div class="side">
      <Part {title} {level}>
        <ul>
          {#each voices as voice (voice.name)}<LoreVoice {...voice} />{/each}
        </ul>
      </Part>
    </div>
  {/each}
</div>

<style>
  .sides {
    display: grid;
    gap: var(--space-5);
  }
  ul {
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  @media (min-width: 62.01rem) {
    .sides:not(.alone),
    .alone ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
