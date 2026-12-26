<script lang="ts">
  import type { About } from "./facts.ts";
  import FactList from "./FactList.svelte";
  import More from "./More.svelte";
  import Tag from "./Tag.svelte";

  /** What the game's tooltip says, with the effect first and the numbers after it. */
  const { about }: { about: About } = $props();
</script>

{#if about.lines.length > 0}
  <ul>
    {#each about.lines as { when, text }, index (index)}
      <li>
        {#if when}<b>{when}:</b>{/if}
        {text}
      </li>
    {/each}
  </ul>
{/if}
{#if about.isIllegal || about.isQuestItem}
  <p class="tags">
    {#if about.isIllegal}<Tag text="Illegal, most merchants won't buy it" isCrime />{/if}
    {#if about.isQuestItem}<Tag text="Quest item" />{/if}
  </p>
{/if}
{#if about.facts.length > 0}<FactList facts={about.facts} isGrid />{/if}
{#if about.more.length > 0}
  <More title="{about.more.length} more numbers"><FactList facts={about.more} isGrid /></More>
{/if}
{#if about.description}<p class="description">{about.description}</p>{/if}

<style>
  ul {
    display: grid;
    gap: 0.25rem;
    font-size: var(--title-3);
    line-height: 1.3;
  }
  .tags {
    display: flex;
    gap: 0.375rem;
    margin-top: var(--space-2);
  }
  .description {
    max-width: 46rem;
    margin-top: var(--space-3);
    color: var(--ink-soft);
    font-style: italic;
  }
</style>
