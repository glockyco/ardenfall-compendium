<script lang="ts">
  import type { MenuEntry } from "../menu.ts";
  import MenuArt from "./MenuArt.svelte";

  /** All kinds of items, each with the picture and the name that it has in the menu. */
  const { kinds }: { kinds: readonly MenuEntry[] } = $props();
  /** Something slim fills only a part of the width, so a small picture of it is enough. */
  const widthOf = ({ art: { cutout } }: MenuEntry) =>
    `${(6 * Math.min(1, cutout ? cutout.width / cutout.height : 1)).toFixed(1)}rem`;
</script>

<section aria-labelledby="home-items">
  <h2 id="home-items"><a href="/items" data-no-card>Items</a></h2>
  <ul>
    {#each kinds as kind (kind.href)}
      {@const { name, href, art } = kind}
      <li>
        <a {href} data-no-card>
          <i><MenuArt {art} sizes={widthOf(kind)} /></i><strong>{name}</strong>
        </a>
      </li>
    {/each}
  </ul>
</section>

<style>
  section {
    height: 100%;
    padding: var(--inset);
    clip-path: var(--chipped);
    background: linear-gradient(160deg, var(--paint-violet), var(--paint-violet-deep) 75%);
  }
  h2 {
    margin-bottom: var(--space-4);
    font: var(--font-poster);
  }
  a {
    color: var(--ink);
    text-decoration: none;
  }
  h2 a:hover,
  a:hover strong {
    color: var(--beam);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-4) var(--space-2);
  }
  li {
    container-type: inline-size;
  }
  li a {
    display: grid;
    gap: var(--space-2);
    text-align: center;
  }
  li a:focus-visible {
    outline-offset: 2px;
  }
  /* Whatever its shape, a thing is as large as its sun and in the middle of it. */
  i {
    --sun-thing: var(--paint-violet-light);
    --sun-width: 88;
    --sun-foot: 6cqh;
    --foot: 5cqh;
    --high: 90;
    --broad: 96;
    --rest: 50%;
    position: relative;
    height: 6.25rem;
  }
  i :global(.art) {
    overflow: visible;
    background: none;
  }
  strong {
    font: var(--font-tile);
    white-space: nowrap;
  }
  @media (max-width: 40rem) {
    ul {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--space-3) var(--space-1);
    }
  }
  /* Two long names beside each other would touch. */
  @media (max-width: 22.5rem) {
    strong {
      font: var(--font-label);
    }
  }
</style>
