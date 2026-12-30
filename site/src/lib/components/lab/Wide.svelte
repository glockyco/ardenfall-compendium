<script lang="ts">
  import type { MenuEntry } from "../../menu.ts";
  import MedalCase from "../MedalCase.svelte";

  interface Props {
    entry: MenuEntry;
    sizes?: string;
    isHere?: boolean;
    isLarge?: boolean;
  }
  /** A page as a wide picture with its name on the lower left. */
  const { entry, sizes = "30rem", isHere = false, isLarge = false }: Props = $props();
  const { scene, cutout, medals } = $derived(entry.art);
</script>

<a
  class:large={isLarge}
  class:painted={!scene}
  href={entry.href}
  aria-current={isHere ? "page" : undefined}
  data-no-card
>
  {#if scene}<img
      src={scene.src}
      srcset={scene.srcset}
      {sizes}
      alt=""
      loading="lazy"
      decoding="async"
    />
  {:else if cutout}<img
      class="figure"
      src={cutout.src}
      srcset={cutout.srcset}
      sizes="16rem"
      alt=""
      loading="lazy"
      decoding="async"
    />
  {:else if medals}<span><MedalCase icons={medals} /></span>{/if}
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
  .painted {
    background:
      radial-gradient(circle at 62% 105%, var(--paint-dusk) 0 38%, transparent 38.5%),
      linear-gradient(160deg, var(--paint-violet), var(--paint-violet-deep));
  }
  img,
  span {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .figure {
    inset: auto auto 0 62%;
    width: auto;
    height: 92%;
    max-width: none;
    translate: -50% 0;
    object-fit: contain;
  }
  a::after {
    content: "";
    position: absolute;
    inset: 40% 0 0;
    background: linear-gradient(
      transparent,
      color-mix(in srgb, var(--ground-deep) 88%, transparent) 88%
    );
  }
  b {
    position: absolute;
    z-index: 1;
    left: var(--space-3);
    right: var(--space-3);
    bottom: var(--space-2);
    font: var(--font-group);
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
    img {
      transition: scale var(--slow) var(--ease);
    }
    a:hover img:not(.figure) {
      scale: 1.04;
    }
  }
</style>
