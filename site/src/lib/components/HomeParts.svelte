<script lang="ts">
  import Cards from "#lib/full/Cards.svelte";
  import type { homeParts } from "#lib/full/home.server.ts";

  const { parts }: { parts: ReturnType<typeof homeParts> } = $props();
</script>

<section class="places" aria-labelledby="home-places">
  <div class="head">
    <h2 id="home-places">Places</h2>
    <a class="button quiet" href="/places">All places</a>
  </div>
  <ul>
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
</section>

<div class="people brushed">
  <section aria-labelledby="home-people">
    <div class="head">
      <h2 id="home-people">People</h2>
      <a class="button quiet" href="/people">All people</a>
    </div>
    <Cards items={parts.people.shown} />
  </section>
</div>
<section class="brushed" aria-labelledby="home-creatures">
  <div class="head">
    <h2 id="home-creatures">Creatures</h2>
    <a class="button quiet" href="/creatures">All creatures</a>
  </div>
  <Cards items={parts.creatures.shown} />
</section>
<section aria-labelledby="home-items">
  <div class="head">
    <h2 id="home-items">Items</h2>
    <a class="button quiet" href="/items">All items</a>
  </div>
  <Cards items={parts.items.shown} />
</section>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
    gap: 0.375rem;
  }
  li a {
    position: relative;
    display: block;
    aspect-ratio: 3 / 2;
    overflow: hidden;
    clip-path: var(--chipped);
    color: var(--ink);
  }
  li img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: filter var(--calm);
  }
  li a::after {
    content: "";
    position: absolute;
    inset: 55% 0 0;
    background: linear-gradient(to top, rgb(24 7 10 / 88%) 25%, rgb(24 7 10 / 0%));
  }
  li span {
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
  /* The painted edge of what follows lies over its end. */
  .places,
  .people section {
    padding-bottom: calc(var(--space-5) + var(--brush));
  }
  .head {
    display: flex;
    align-items: end;
    justify-content: space-between;
    margin-bottom: var(--space-4);
  }
  h2 {
    font-size: var(--title-2);
    line-height: 1;
  }
  @media (hover: hover) {
    a:hover img {
      filter: brightness(1.18);
    }
  }
</style>
