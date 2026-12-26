<script lang="ts">
  import type { MenuEntry } from "../menu.ts";
  import MenuArt from "./MenuArt.svelte";

  /** A page of the menu as a painted scene with its name. */
  const { entry, isHere, sizes }: { entry: MenuEntry; isHere: boolean; sizes: string } = $props();
</script>

<a class="tile" href={entry.href} aria-current={isHere ? "page" : undefined}>
  <MenuArt art={entry.art} {sizes} />
  <b>{entry.name}</b>
</a>

<style>
  .tile {
    position: relative;
    display: flex;
    align-items: flex-end;
    width: 100%;
    height: 100%;
    overflow: hidden;
    clip-path: var(--chipped);
    color: var(--ink);
    text-decoration: none;
  }
  b {
    position: relative;
    z-index: 2;
    width: 100%;
    padding: 3.5rem var(--space-3) var(--space-3);
    background: linear-gradient(transparent, rgb(24 7 10 / 82%) 52%, rgb(24 7 10 / 94%));
    font: 700 var(--tile-name) / 1.05 var(--display);
  }
  .tile:hover b,
  .tile[aria-current] b {
    color: var(--beam);
  }
  .tile:focus-visible {
    outline: none;
  }
  .tile:focus-visible::after {
    content: "";
    position: absolute;
    inset: 0.35rem;
    z-index: 3;
    border: 3px solid var(--beam);
  }
</style>
