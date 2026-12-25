<script lang="ts">
  import Cards from "#lib/full/Cards.svelte";
  import type { homeParts } from "#lib/full/home.server.ts";

  const { parts }: { parts: ReturnType<typeof homeParts> } = $props();
</script>

<ul class="places">
  {#each parts.places as { name, href, picture: scene } (href)}
    <li>
      <a {href}>
        <img
          src={scene.src}
          srcset={scene.srcset}
          sizes="(max-width: 48rem) 92vw, 33vw"
          alt=""
          loading="lazy"
          decoding="async"
        />
        <span>{name}</span>
      </a>
    </li>
  {/each}
</ul>
<p class="all"><a class="button quiet" href="/places">All places</a></p>

<div class="people brushed">
  <section aria-labelledby="home-people">
    <h2 id="home-people">People</h2>
    <Cards items={parts.people.shown} />
    <p><a class="button quiet" href="/people">All people</a></p>
  </section>
</div>
<section class="brushed" aria-labelledby="home-creatures">
  <h2 id="home-creatures">Creatures</h2>
  <Cards items={parts.creatures.shown} />
  <p><a class="button quiet" href="/creatures">All creatures</a></p>
</section>
<section aria-labelledby="home-items">
  <h2 id="home-items">Items</h2>
  <Cards items={parts.items.shown} />
  <p><a class="button quiet" href="/items">All items</a></p>
</section>

<style>
  .places {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
    gap: 0.375rem;
    padding: 0 var(--sides);
  }
  .all {
    padding: var(--space-4) var(--sides) var(--space-6);
  }
  .places a {
    position: relative;
    display: block;
    aspect-ratio: 3 / 2;
    overflow: hidden;
    clip-path: var(--chipped);
    color: var(--ink);
  }
  .places img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: filter var(--calm);
  }
  .places a::after {
    content: "";
    position: absolute;
    inset: 55% 0 0;
    background: linear-gradient(to top, rgb(24 7 10 / 88%) 25%, rgb(24 7 10 / 0%));
  }
  .places span {
    position: absolute;
    bottom: var(--space-3);
    left: var(--space-3);
    z-index: 1;
    font: 700 clamp(1.5rem, 1rem + 1vw, 2.125rem) / 1.05 var(--display);
  }
  /* The sun has to stand out from the crimson ground too. */
  .people.brushed {
    --sun-person: #c9502f;
    background: var(--crimson);
  }
  .brushed {
    background: var(--ground);
  }
  section {
    padding: var(--space-4) var(--sides) var(--space-5);
  }
  .people section {
    padding-bottom: calc(var(--space-5) + var(--brush));
  }
  h2 {
    margin-bottom: var(--space-4);
  }
  p {
    margin-top: var(--space-4);
  }
  @media (hover: hover) {
    a:hover img {
      filter: brightness(1.18);
    }
  }
</style>
