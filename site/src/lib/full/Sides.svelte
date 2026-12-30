<script lang="ts">
  import type { Side } from "./opinion.server.ts";
  import Points from "./Points.svelte";

  /** Quests of which a player can finish only one, each with whom it wins and whom it loses. */
  const { sides }: { sides: readonly (readonly [Side, Side])[] } = $props();
</script>

{#snippet quest({ name, href, changes }: Side)}
  <div class="quest">
    <h3>
      {#if href}<a {href}>{name}</a>{:else}{name}{/if}
    </h3>
    {#each changes as change (change.who)}<Points {...change} />{/each}
  </div>
{/snippet}

{#each sides as [one, other] (one.name)}
  <div class="choice">
    {@render quest(one)}
    <span class="or">or</span>
    {@render quest(other)}
  </div>
{/each}

<style>
  .choice {
    display: grid;
    gap: var(--space-3) var(--space-5);
    margin-top: var(--space-4);
  }
  .quest {
    display: grid;
    gap: var(--space-1);
    align-content: start;
  }
  h3 {
    font-size: var(--title-4);
    line-height: 1.15;
  }
  .or {
    color: var(--beam);
    font: 700 var(--title-3) / 1 var(--display);
  }
  @media (min-width: 40.01rem) {
    .choice {
      grid-template-columns: auto auto auto;
      justify-content: start;
      align-items: start;
    }
  }
</style>
