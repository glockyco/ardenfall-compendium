<script lang="ts">
  import type { NotePicture } from "#lib/guide/topics.ts";
  import type { ShownEffects } from "../effects.server.ts";
  import Icon from "../Icon.svelte";
  import Part from "../Part.svelte";
  import Pieces from "../Pieces.svelte";
  import Shot from "./Shot.svelte";

  /** The effects on the player beside those on enemies. Each has an address, so that texts and the search lead to it. */
  const { groups, shots = [] }: { groups: ShownEffects; shots?: readonly NotePicture[] } = $props();
</script>

{#if shots.length > 0}
  <div class="shots">
    {#each shots as shot (shot.name)}
      <Shot {...shot} width={960} height={480} sizes="(max-width: 40rem) 100vw, 32rem" />
    {/each}
  </div>
{/if}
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
  .shots {
    display: grid;
    gap: var(--space-3);
  }
  /* The one with text gets the whole width, and the icons on the other two stay large enough to be told apart. */
  @media (min-width: 40.01rem) {
    .shots {
      grid-template-columns: 1fr 1fr;
      align-items: start;
    }
    .shots > :global(:nth-child(2)) {
      grid-area: 2 / 1 / 3 / 3;
    }
  }
  @media (min-width: 62.01rem) {
    .shots {
      grid-template-columns: repeat(3, 1fr);
    }
    .shots > :global(:nth-child(2)) {
      grid-area: auto;
    }
  }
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
