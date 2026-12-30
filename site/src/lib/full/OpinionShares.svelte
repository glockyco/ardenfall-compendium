<script lang="ts">
  import Icon from "./Icon.svelte";
  import type { Share } from "./opinion.server.ts";
  import Pieces from "./Pieces.svelte";

  /** What changes how much a person likes the player, and by how much. */
  const { shares }: { shares: readonly Share[] } = $props();
</script>

<ul>
  {#each shares as { id, name, href, looks, counts, line } (id)}
    <li>
      <span class="looks">
        {#each looks as look, at (at)}<Icon {look} size={40} />{/each}
      </span>
      <h3>
        {#if href}<a {href}>{name}</a>{:else}{name}{/if}
      </h3>
      <div class="rest">
        {#if counts.length > 0}
          <dl>
            {#each counts as { points, what } (what)}
              <div>
                <dt>{what}</dt>
                <dd class:good={points.startsWith("+")}>{points}</dd>
              </div>
            {/each}
          </dl>
        {/if}
        {#if line.length > 0}<p><Pieces pieces={line} /></p>{/if}
      </div>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
    gap: var(--space-4) var(--space-5);
    margin-top: var(--space-4);
  }
  .looks {
    display: flex;
  }
  .looks > :global(* + *) {
    margin-left: -0.75rem;
  }
  h3 {
    margin-top: var(--space-2);
    font-size: var(--title-4);
    line-height: 1.15;
  }
  .rest {
    margin-top: var(--space-1);
  }
  /* The number stands before what it is for, as on the scale of the clothes below. */
  dl > div {
    display: flex;
    flex-direction: row-reverse;
    justify-content: flex-end;
    align-items: baseline;
    gap: var(--space-2);
    line-height: 1.5;
  }
  dd {
    flex: none;
    margin: 0;
    color: var(--tone-creature);
    font-weight: 800;
    white-space: nowrap;
  }
  dd.good {
    color: var(--tone-plant);
  }
  dl + p {
    margin-top: var(--space-1);
  }
  p,
  dt {
    color: var(--ink-soft);
    font-size: var(--text-small);
    line-height: 1.35;
  }
  @media (max-width: 40rem) {
    ul {
      gap: var(--space-4);
    }
    li {
      display: grid;
      grid-template-columns: 5.5rem minmax(0, 1fr);
      column-gap: var(--space-2);
    }
    li > :not(.looks) {
      grid-column: 2;
    }
    .looks {
      grid-row: span 2;
      justify-content: center;
      align-self: start;
    }
    .looks > :global(* + *) {
      margin-left: -2.25rem;
    }
    h3 {
      margin-top: 0;
    }
  }
</style>
