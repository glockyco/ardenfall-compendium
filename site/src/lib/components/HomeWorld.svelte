<script lang="ts">
  import type { homeWorld } from "#lib/full/homeworld.server.ts";

  /** The whole world, with a way to the map and to the page of each region and town. */
  const { world }: { world: ReturnType<typeof homeWorld> } = $props();
</script>

<section aria-labelledby="home-map">
  <div class="ground" style:--shape={world.shape}>
    {#each world.tiles as { src, right, down, width, height } (src)}
      <img
        {src}
        style="left:{right}%;top:{down}%;width:{width}%;height:{height}%"
        alt=""
        loading="lazy"
        decoding="async"
      />
    {/each}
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
    margin: var(--space-5) 0 var(--space-3);
    aspect-ratio: var(--shape);
  }
  /* Above the size of a phone it doesn't fill more than a screen. */
  @media (min-width: 34rem) and (max-width: 47.99rem) {
    .ground {
      width: min(100%, 44rem * var(--shape));
    }
  }
  img {
    position: absolute;
    max-width: none;
    transition: filter var(--calm);
  }
  h2 {
    position: absolute;
    top: var(--inset);
    left: var(--inset);
    font: 700 var(--title-2) / 1 var(--display);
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
    font: 700 clamp(1.125rem, 5.4cqi, 1.625rem) / 1.05 var(--display);
    text-align: center;
    text-decoration: none;
    text-shadow:
      0 0 0.35rem var(--ground-deep),
      0 0 0.35rem var(--ground-deep),
      0 0 0.75rem var(--ground-deep),
      0 0 1.25rem var(--ground-deep);
  }
  .region {
    width: min-content;
    padding: var(--space-2);
  }
  .town {
    font-size: clamp(1.0625rem, 4cqi, 1.1875rem);
    color: #ffc9a0;
  }
  a:hover {
    color: var(--beam);
  }
</style>
