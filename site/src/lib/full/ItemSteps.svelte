<script lang="ts">
  import { inOne } from "./links.ts";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import type { ItemStep, WayText } from "./questguides.server.ts";

  /** The steps of the walkthroughs that lead to an item. The page of the item otherwise only knows the spot. */
  const { steps, item }: { steps: readonly ItemStep[]; item: string } = $props();
</script>

{#snippet said(texts: readonly WayText[])}
  {@const plain = texts.filter(({ mark }) => mark === null)}
  {#if plain.length > 0}
    <p><Pieces pieces={inOne(plain.map(({ pieces }) => pieces))} /></p>
  {/if}
  {#each texts.filter(({ mark }) => mark !== null) as { mark, pieces } (mark)}
    <p><b>{mark}</b> <Pieces {pieces} /></p>
  {/each}
{/snippet}

<Part id="way" title="How to get it">
  {#each steps as { quest, number, href, name, texts, ways, picture } (href)}
    <div class="step">
      <div class="flow">
        <!-- The text of a step goes on from its title, such as "His camp" after "Go to Hermit Yogek". -->
        {#if name !== item}<h3>{name}</h3>{/if}
        {@render said(texts)}
        {#if ways.length > 0}
          <ul>
            {#each ways as way (way.name)}
              <li>
                <strong>{way.name}</strong>
                {@render said(way.texts)}
              </li>
            {/each}
          </ul>
        {/if}
        <p><a {href}>Step {number} of "{quest}"</a></p>
      </div>
      {#if picture}
        {@const { src, srcset, width, height, alt } = picture}
        <img
          {src}
          {srcset}
          sizes="(max-width: 40rem) 90vw, 16rem"
          {width}
          {height}
          {alt}
          loading="lazy"
        />
      {/if}
    </div>
  {/each}
</Part>

<style>
  .step {
    display: flex;
    gap: var(--space-4);
    align-items: start;
  }
  .step + .step {
    margin-top: var(--space-4);
  }
  .step > div {
    flex: 1;
    min-width: 0;
    max-width: var(--reading);
  }
  h3 {
    margin-bottom: var(--space-2);
  }
  ul {
    display: grid;
    gap: var(--space-3);
  }
  img {
    flex: none;
    width: 16rem;
    height: auto;
    aspect-ratio: 3 / 2;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  @media (max-width: 40rem) {
    .step {
      flex-direction: column;
      gap: var(--space-3);
    }
    img {
      width: 100%;
    }
  }
</style>
