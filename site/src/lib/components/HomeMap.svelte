<script lang="ts">
  import type { homeMap } from "#lib/full/home.server.ts";

  /** The world from above, across the page. All of it leads to the map that moves. */
  const { map }: { map: NonNullable<ReturnType<typeof homeMap>> } = $props();
</script>

<a href="/map" style:--shape={map.shape}>
  <div class="window">
    <div class="ground">
      {#each map.tiles as { src, x, y, isAside } (src)}
        <img
          class:aside={isAside}
          {src}
          alt=""
          loading="lazy"
          decoding="async"
          style:left={x}
          style:top={y}
          style:width="calc({map.width} + 1px)"
          style:height="calc({map.height} + 1px)"
        />
      {/each}
      {#each map.towns as { name, x, y } (name)}
        <span style:left={x} style:top={y}>{name}</span>
      {/each}
    </div>
  </div>
  <div class="title">
    <h2>Map</h2>
    <strong class="button quiet">World map</strong>
  </div>
</a>

<style>
  a {
    position: relative;
    display: block;
    color: var(--ink);
    text-decoration: none;
  }
  .window {
    position: relative;
    display: grid;
    justify-content: center;
    overflow: hidden;
    background: var(--shallows);
  }
  /* A phone shows the middle of it, large enough to recognize the land. */
  .ground {
    position: relative;
    width: max(100vw, 60rem);
    aspect-ratio: var(--shape);
    /* The tiles wait until the reader is a screen away. */
    content-visibility: auto;
  }
  img {
    position: absolute;
    max-width: none;
    transition: filter var(--calm);
  }
  /* A phone neither shows nor loads what lies beyond its middle. */
  @media (max-width: 27rem) {
    .aside {
      display: none;
    }
  }
  span {
    position: absolute;
    translate: -50% -50%;
    font: 700 1.4375rem/1 var(--display);
    white-space: nowrap;
    paint-order: stroke fill;
    -webkit-text-stroke: 5px var(--ground-deep);
  }
  /* Painted over at both edges, and dark below the name. */
  .window::before,
  .window::after {
    content: "";
    position: absolute;
    inset: auto 0 -1px;
    z-index: 1;
    height: var(--brush);
    background: var(--ground);
    mask: url("../assets/brush-edge.svg") 25% 100% / auto 100% repeat-x;
  }
  .window::before {
    inset: -1px 0 auto;
    scale: -1 -1;
  }
  .title {
    position: absolute;
    inset: auto 0 0;
    z-index: 1;
    display: flex;
    align-items: end;
    justify-content: space-between;
    padding: var(--space-6) var(--sides) calc(var(--brush) * 0.9);
    background: linear-gradient(transparent, color-mix(in srgb, var(--ground) 80%, transparent));
  }
  h2 {
    font-size: var(--title-2);
    line-height: 1;
  }
  a:hover img {
    filter: brightness(1.12);
  }
  a:hover h2 {
    color: var(--beam);
  }
</style>
