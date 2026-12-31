<script lang="ts">
  import Icon from "./Icon.svelte";
  import type { WornSet } from "./opinion.server.ts";
  import Points from "./Points.svelte";

  /** Clothes that change how much people like whoever wears a piece of them. */
  const { sets }: { sets: readonly WornSet[] } = $props();
</script>

<ul>
  {#each sets as { name, pieces, changes, means } (name)}
    <li>
      <div class="pieces">
        {#each pieces as { name: piece, href, look } (href)}
          <a {href} class="piece"><Icon {look} size={52} /><span>{piece}</span></a>
        {/each}
      </div>
      <div>
        <h3>{name}</h3>
        {#each changes as change (change.who)}<Points {...change} />{/each}
        {#if means}<p class="means">{means}</p>{/if}
      </div>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(19rem, 100%), 1fr));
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
  h3 {
    margin-bottom: var(--space-1);
  }
  .means {
    margin-top: var(--space-1);
    color: var(--ink-soft);
    font: var(--font-small);
  }
</style>
