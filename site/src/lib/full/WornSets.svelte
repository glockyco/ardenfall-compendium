<script lang="ts">
  import { linesOf } from "#lib/lines.ts";
  import Icon from "./Icon.svelte";
  import type { WornSet } from "./opinion.server.ts";
  import Points from "./Points.svelte";

  /** Clothes that change how much people like whoever wears a piece of them. */
  const { sets }: { sets: readonly WornSet[] } = $props();
</script>

<ul style:--across={linesOf(sets.length, 3).across}>
  {#each sets as { name, pieces, changes, means } (name)}
    <li>
      <h3>{name}</h3>
      <div>
        {#each changes as change (change.who)}<Points {...change} />{/each}
        {#if means}<p class="means">{means}</p>{/if}
      </div>
      <div class="pieces">
        {#each pieces as { name: piece, href, look } (href)}
          <a {href} class="piece"><Icon {look} size={52} /><span>{piece}</span></a>
        {/each}
      </div>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(var(--across), minmax(0, 1fr));
    gap: var(--space-5) var(--space-6);
    margin-top: var(--space-4);
  }
  li {
    display: grid;
    align-content: start;
    gap: var(--space-2);
  }
  .pieces {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3) var(--space-2);
  }
  .piece {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: var(--space-1);
    width: 6rem;
    font: var(--font-small);
    text-align: center;
  }
  /* Three stand beside each other on the narrowest phone too. */
  @media (max-width: 22.5rem) {
    .pieces {
      gap: var(--space-1);
    }
    .piece {
      width: 5.5rem;
    }
  }
  @media (max-width: 40rem) {
    ul {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .means {
    margin-top: var(--space-1);
    color: var(--ink-soft);
    font: var(--font-small);
  }
</style>
