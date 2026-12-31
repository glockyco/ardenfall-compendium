<script lang="ts">
  import type { ShownEffects } from "../effects.server.ts";
  import Icon from "../Icon.svelte";
  import Part from "../Part.svelte";
  import Pieces from "../Pieces.svelte";

  /** The effects on the player beside those on enemies. Each has an address, so that texts and the search lead to it. */
  const { groups }: { groups: ShownEffects } = $props();
</script>

<div class="groups">
  {#each groups as { id: group, title, effects } (group)}
    <Part id={group} {title} level="h3">
      <ul>
        {#each effects as { id, name, look, pieces } (id)}
          <li {id}>
            <Icon {look} size={37} />
            <div>
              <p class="name">{name}</p>
              <p><Pieces {pieces} isRow /></p>
            </div>
          </li>
        {/each}
      </ul>
    </Part>
  {/each}
</div>

<style>
  /* The headings belong to the rows, so they stand farther from the introduction. */
  .groups {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(26rem, 100%), 1fr));
    gap: var(--space-4) var(--space-5);
    margin-top: var(--space-5);
    align-items: start;
  }
  /* The gap keeps the groups apart. */
  .groups > :global(section:not(:first-child)) {
    margin-top: 0;
  }
  ul {
    display: grid;
    gap: var(--space-3);
  }
  li {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: 3.5rem minmax(0, 1fr);
    column-gap: var(--space-3);
    align-items: start;
    max-width: var(--reading);
  }
  .name {
    font: var(--font-name);
  }
  /* The rows look alike, so the one that a link leads to stands out. */
  li:target::before {
    content: "";
    position: absolute;
    inset: -0.5rem -0.75rem;
    z-index: -1;
    background: var(--lit);
    clip-path: var(--chipped);
  }
</style>
