<script lang="ts">
  import type { LoreAnswersView } from "./lore.ts";
  import LoreExchange from "./LoreExchange.svelte";
  import LorePost from "./LorePost.svelte";
  import Part from "./Part.svelte";

  /** What everybody says, then what the developers wrote. */
  const { exchanges, post, level = "h2" }: LoreAnswersView & { level?: "h2" | "h3" } = $props();
</script>

<div class="exchanges">
  {#each exchanges as voices, at (at)}<LoreExchange {voices} />{/each}
</div>
{#if post}
  <div class="post">
    <Part title="From the developers" {level}><LorePost {...post} /></Part>
  </div>
{/if}

<style>
  /* Below each other, all voices keep one distance. Side by side, the rows need more than the two in them. */
  .exchanges {
    display: grid;
    gap: var(--space-5);
  }
  @media (min-width: 62.01rem) {
    .exchanges {
      gap: var(--space-part);
    }
  }
  .post {
    margin-top: var(--space-part);
  }
</style>
