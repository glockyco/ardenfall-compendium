<script lang="ts">
  import type { MenuEntry } from "../menu.ts";
  import MenuArt from "./MenuArt.svelte";

  interface Props {
    entry: MenuEntry;
    isHere?: boolean;
    sizes: string;
    /** A low tile has its name at the left and its picture at the right. */
    isBand?: boolean;
    onclick?: () => void;
  }
  /** A page of the menu as a painted scene with its name. */
  const { entry, isHere = false, sizes, isBand = false, onclick }: Props = $props();
</script>

<a
  class="tile"
  class:band={isBand}
  href={entry.href}
  aria-current={isHere ? "page" : undefined}
  {onclick}
>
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
    background: linear-gradient(
      transparent,
      color-mix(in srgb, var(--ground-deep) 82%, transparent) 52%,
      color-mix(in srgb, var(--ground-deep) 94%, transparent)
    );
    font: var(--font-group);
  }
  .band {
    align-items: center;
  }
  .band b {
    width: 58%;
    padding: 0 0 0 var(--space-3);
    background: none;
    /* A long name may reach into the picture, but never breaks within a word. */
    overflow-wrap: normal;
  }
  .band > :global(.art) {
    left: 38%;
  }
  .band::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    background: linear-gradient(90deg, var(--paint-shade) 38%, transparent 62%);
  }
  @media (max-width: 40rem) {
    .band > :global(.art) {
      left: 47%;
    }
    .band::before {
      background: linear-gradient(90deg, var(--paint-shade) 46%, transparent 68%);
    }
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
