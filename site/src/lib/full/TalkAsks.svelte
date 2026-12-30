<script lang="ts">
  import type { TalkAsk } from "../../../../pipeline/src/publish/document.ts";
  import Tag from "./Tag.svelte";

  /** What a player says, with what it takes. Several ways to say it lead to one answer. */
  const { asks }: { asks: readonly TalkAsk[] } = $props();
</script>

{#each asks as { text, needs } (text)}
  <span class="ask">
    {#each needs as need (need)}<Tag text={need} />{/each}
    {text}
  </span>
{/each}

<style>
  .ask {
    display: block;
    max-width: var(--reading);
    color: var(--link);
    font-weight: 800;
    line-height: 1.35;
  }
  .ask + .ask {
    margin-top: var(--space-1);
  }
</style>
