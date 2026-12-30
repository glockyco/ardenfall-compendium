<script lang="ts">
  import type { MenuEntry } from "../../menu.ts";

  interface Props {
    entry: MenuEntry;
    sizes?: string;
    isHere?: boolean;
  }
  /** A page as a figure before its sun, or as a round window into a place. The name stands below. */
  const { entry, sizes = "10rem", isHere = false }: Props = $props();
  const { scene, cutout, sun, isStanding, isClose, tone } = $derived(entry.art);
  const SUNS = { person: "var(--sun-person)", creature: "var(--sun-creature)", thing: "var(--sun-thing)" }; // prettier-ignore
</script>

<a href={entry.href} aria-current={isHere ? "page" : undefined} data-no-card>
  <span class="round" style:--sun={sun ? SUNS[sun] : (tone ?? "var(--panel-raised)")}>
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
        class:symbols={!sun}
        class:across={cutout.isAcross}
        style:--lift={cutout.lift}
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
    width: var(--round, 7rem);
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
    clip-path: path("M0 0H1000V0H0Z");
    clip-path: inset(0 0 0 0 round 0 0 50% 50% / 0 0 44% 44%);
  }
  .symbols {
    bottom: 14%;
    width: 78%;
    height: 72%;
  }
  .across {
    width: auto;
    height: 118%;
    bottom: 50%;
    translate: -50% 50%;
    rotate: 40deg;
    filter: brightness(var(--lift, 1));
  }
  b {
    font: var(--font-tile);
    white-space: nowrap;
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
