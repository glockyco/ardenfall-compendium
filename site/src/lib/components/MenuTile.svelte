<script lang="ts">
  import type { MenuEntry } from "../menu.ts";
  import MenuArt from "./MenuArt.svelte";

  interface Props {
    entry: MenuEntry;
    sizes: string;
    isHere?: boolean;
    /** Its name stands like a heading where there is room. */
    isLarge?: boolean;
    onclick?: (() => void) | undefined;
  }
  /** A page as a wide picture with its name on the lower left. It fills its parent. */
  const { entry, sizes, isHere = false, isLarge = false, onclick }: Props = $props();
</script>

<a
  class:large={isLarge}
  href={entry.href}
  aria-current={isHere ? "page" : undefined}
  data-no-card
  {onclick}
>
  <MenuArt art={entry.art} {sizes} />
  <b>{entry.name}</b>
</a>

<style>
  a {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    clip-path: var(--chipped);
    background: var(--panel);
    color: var(--ink);
    text-decoration: none;
  }
  a::after {
    content: "";
    position: absolute;
    inset: 25% 0 0;
    background: linear-gradient(
      transparent,
      color-mix(in srgb, var(--ground-deep) 62%, transparent) 45%,
      color-mix(in srgb, var(--ground-deep) 90%, transparent)
    );
  }
  b {
    position: absolute;
    z-index: 1;
    left: var(--space-3);
    right: var(--space-3);
    bottom: var(--space-2);
    font: var(--font-group);
    /* A long name may reach the edge, but never breaks within a word. */
    overflow-wrap: normal;
  }
  @media (max-width: 22.5rem) {
    b {
      left: var(--space-2);
      right: 0;
      /* "Achievements" in larger letters only just fits here, and other systems draw them a little wider. */
      font: var(--font-tile);
    }
  }
  @media (min-width: 75.01rem) {
    .large b {
      font: var(--font-part);
      bottom: var(--space-3);
    }
  }
  a:is(:hover, [aria-current]) b {
    color: var(--beam);
  }
  a:focus-visible {
    outline: none;
  }
  a:focus-visible::before {
    content: "";
    position: absolute;
    inset: 0.35rem;
    z-index: 2;
    border: 3px solid var(--beam);
  }
  @media (prefers-reduced-motion: no-preference) {
    a > :global(.art) {
      transition: scale var(--slow) var(--ease);
    }
    a:hover > :global(.art) {
      scale: 1.04;
    }
  }
</style>
