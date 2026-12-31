<script lang="ts">
  import type { homeWorld } from "#lib/full/homeworld.server.ts";

  /** The whole world, with a way to the map and to the page of each region and town. */
  const { world }: { world: ReturnType<typeof homeWorld> } = $props();
</script>

<section aria-labelledby="home-map">
  <div class="ground" style:--shape={world.picture.width / world.picture.height}>
    <img
      src={world.picture.src}
      srcset={world.picture.srcset}
      sizes="(max-width: 47.99rem) calc(100vw - 3.25rem), 29rem"
      width={world.picture.width}
      height={world.picture.height}
      alt=""
      loading="lazy"
      decoding="async"
    />
    {#each world.towns as { name, href, right, down } (href)}
      <a class="town" {href} style="left:{right}%;top:{down}%">{name}</a>
    {/each}
    {#each world.regions as { name, href, right, down } (href)}
      <a class="region" {href} style="left:{right}%;top:{down}%">{name}</a>
    {/each}
  </div>
  <h2 id="home-map"><a href="/map">Map</a></h2>
</section>

<style>
  section {
    position: relative;
    display: grid;
    place-items: center;
    height: 100%;
    overflow: hidden;
    clip-path: var(--chipped);
    background: radial-gradient(
      ellipse 62% 52% at 50% 52%,
      color-mix(in srgb, var(--shallows) 55%, var(--ground-deep)),
      var(--ground-deep)
    );
  }
  .ground {
    position: relative;
    container-type: inline-size;
    width: calc(100% - 2 * var(--space-2));
    margin: var(--map-top, var(--space-5)) 0 var(--space-3);
    aspect-ratio: var(--shape);
  }
  /* Above the size of a phone it doesn't fill more than a screen. */
  @media (min-width: 34rem) and (max-width: 47.99rem) {
    .ground {
      width: min(100%, 44rem * var(--shape));
    }
  }
  img {
    width: 100%;
    height: 100%;
  }
  h2 {
    position: absolute;
    top: var(--inset);
    left: var(--inset);
    font: var(--font-poster);
  }
  h2 a {
    color: var(--ink);
    text-decoration: none;
  }
  /* All of it leads to the map, but for the names. */
  h2 a::before {
    content: "";
    position: absolute;
    inset: -10rem -100vw -200vh -10rem;
  }
  section:has(h2 a:hover) h2 a {
    color: var(--beam);
  }
  .town,
  .region {
    position: absolute;
    z-index: 1;
    translate: -50% -50%;
    color: var(--ink);
    font: var(--font-group);
    text-align: center;
    text-decoration: none;
    text-shadow:
      0 0 0.35rem var(--ground-deep),
      0 0 0.35rem var(--ground-deep),
      0 0 0.75rem var(--ground-deep),
      0 0 1.25rem var(--ground-deep);
  }
  .region {
    width: max-content;
    max-width: 10rem;
    padding: var(--space-1) var(--space-2);
    font: var(--font-tile);
    text-wrap: balance;
  }
  /* The edge of the map would cut off a ring outside the name. */
  :is(.town, .region):focus-visible {
    outline-offset: -2px;
  }
  .town {
    font: var(--font-tile);
    color: var(--paint-dawn);
  }
  a:hover {
    color: var(--beam);
  }
  /* The names stand closer on a narrow map. */
  @media (max-width: 22.5rem) {
    .town,
    .region {
      font: var(--font-label);
    }
  }
</style>
