<script lang="ts">
  import type { MenuEntry } from "../menu.ts";

  interface Props {
    entry: MenuEntry;
    sizes: string;
    isHere?: boolean;
    onclick?: (() => void) | undefined;
  }
  /** A page as a figure before its sun, or as a round window into a place. The name stands below. */
  const { entry, sizes, isHere = false, onclick }: Props = $props();
  const { scene, cutout, sun, isStanding, isClose } = $derived(entry.art);
</script>

<a href={entry.href} aria-current={isHere ? "page" : undefined} data-no-card {onclick}>
  <span class="round" style:--sun={sun && `var(--sun-${sun})`}>
    <i class:window={!cutout && scene}>
      {#if !cutout && scene}<img
          class:close={isClose}
          src={scene.src}
          srcset={scene.srcset}
          {sizes}
          alt=""
          loading="lazy"
          decoding="async"
        />{/if}
    </i>
    {#if cutout}<img
        class="figure"
        class:standing={isStanding}
        src={cutout.src}
        srcset={cutout.srcset}
        {sizes}
        alt=""
        loading="lazy"
        decoding="async"
      />{/if}
  </span>
  <b>{entry.name}</b>
</a>

<style>
  a {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    color: var(--ink);
    text-align: center;
    text-decoration: none;
  }
  .round {
    position: relative;
    display: block;
    width: var(--round);
    aspect-ratio: 1;
  }
  i {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: 50%;
    background: linear-gradient(
      color-mix(in srgb, var(--sun) 78%, var(--paint-dawn)),
      var(--sun) 45%,
      color-mix(in srgb, var(--sun) 62%, var(--ground))
    );
  }
  .window {
    background: var(--panel);
  }
  .window img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .window .close {
    scale: 2.1;
    object-position: 50% 40%;
  }
  .figure {
    position: absolute;
    left: 50%;
    bottom: 4%;
    width: 96%;
    height: 92%;
    max-width: none;
    object-fit: contain;
    translate: -50% 0;
  }
  /* Someone is cut at the waist, so the sun's edge cuts them too, and the head reaches over it. */
  .standing {
    bottom: 0;
    width: 100%;
    height: 116%;
    object-position: 50% 100%;
    clip-path: inset(0 0 0 0 round 0 0 50% 50% / 0 0 44% 44%);
  }
  b {
    font: var(--font-tile);
  }
  a:is(:hover, [aria-current]) b {
    color: var(--beam);
  }
  a:hover i {
    filter: brightness(1.15);
  }
  @media (prefers-reduced-motion: no-preference) {
    .round {
      transition: translate var(--calm) var(--ease);
    }
    a:hover .round {
      translate: 0 -0.25rem;
    }
  }
</style>
