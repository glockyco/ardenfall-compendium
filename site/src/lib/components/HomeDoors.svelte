<script lang="ts">
  import type { MenuEntry } from "../menu.ts";
  import MenuArt from "./MenuArt.svelte";

  /** What home leads to besides quests, the map and items, with the names and pictures of the menu. */
  const { doors }: { doors: readonly MenuEntry[] } = $props();
</script>

<ul>
  {#each doors as { name, href, art } (href)}
    <li>
      <a {href} data-no-card>
        <MenuArt {art} sizes="(max-width: 40rem) 30vw, 14rem" /><strong>{name}</strong>
      </a>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    /* Three to a line, and two where the longest name would not fit into a third. */
    grid-template-columns: repeat(
      auto-fill,
      minmax(max(8.5rem, (100% - 2 * var(--space-2)) / 3.001), 1fr)
    );
    gap: var(--space-2);
  }
  li {
    container-type: inline-size;
  }
  a {
    position: relative;
    display: block;
    height: clamp(7.5rem, 74cqi, 11.5rem);
    overflow: hidden;
    clip-path: var(--chipped);
    color: var(--ink);
    text-decoration: none;
  }
  a:focus-visible {
    outline: none;
  }
  a:focus-visible::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 2;
    outline: 3px solid var(--beam);
    outline-offset: -6px;
  }
  a::after {
    content: "";
    position: absolute;
    inset: 45% 0 0;
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--ground-deep) 88%, transparent) 22%,
      transparent
    );
  }
  strong {
    position: absolute;
    right: 0;
    bottom: var(--space-2);
    left: 0;
    z-index: 1;
    font: var(--font-tile);
    text-align: center;
    white-space: nowrap;
  }
  @media (min-width: 70rem) {
    strong {
      font: var(--font-group);
    }
  }
  a:hover strong {
    color: var(--beam);
  }
  @media (min-width: 75.01rem) {
    ul {
      grid-template-columns: none;
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
    }
  }
</style>
