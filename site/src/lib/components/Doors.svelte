<script lang="ts">
  import type { Door } from "#lib/full/home.server.ts";
  import MedalCase from "./MedalCase.svelte";

  /** What home leads to besides the quest: a picture and a name each. */
  const { doors }: { doors: readonly Door[] } = $props();
</script>

<ul>
  {#each doors as { name, href, picture, isMap, isDrawn, medals } (href)}
    <li>
      <a {href} class:drawn={isDrawn}>
        {#if medals}<MedalCase icons={medals} />{/if}
        {#if picture}
          <img
            class:map={isMap}
            src={picture.src}
            srcset={picture.srcset}
            sizes="(max-width: 40rem) 50vw, 24rem"
            alt=""
            loading="lazy"
            decoding="async"
          />
        {/if}
        <h2>{name}</h2>
      </a>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: 1fr;
    gap: var(--space-2);
    height: 100%;
    container-type: inline-size;
  }
  /* Three stand in one row. */
  ul:has(li:nth-child(3):last-child) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  a {
    position: relative;
    display: block;
    height: 100%;
    min-height: 10rem;
    overflow: hidden;
    clip-path: var(--chipped);
    color: var(--ink);
    text-decoration: none;
  }
  /* The cut edge hides an outline outside, and the picture one inside, so it lies over both. */
  a:focus-visible {
    outline: none;
  }
  a:focus-visible::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 2;
    outline: 3px solid var(--beam);
    outline-offset: -6px;
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: filter var(--calm);
  }
  /* The edges of the map fade, so only its middle shows. */
  .map {
    background: var(--shallows);
    object-position: 42% 50%;
    scale: 1.5;
  }
  /* The symbols of the skills and the spells, on the ground that things have. */
  .drawn {
    background: radial-gradient(circle at 50% 38%, #5b2c74, #2a1238 80%);
  }
  .drawn img {
    height: calc(100% - 3.25rem);
    padding: 6% 10% 0;
    object-fit: contain;
  }
  a::after {
    content: "";
    position: absolute;
    inset: 50% 0 0;
    background: linear-gradient(to top, rgb(24 7 10 / 90%) 20%, rgb(24 7 10 / 0%));
  }
  h2 {
    position: absolute;
    right: var(--space-3);
    bottom: var(--space-3);
    left: var(--space-3);
    z-index: 1;
    /* The longest name fits in one line of a narrow card, and all names have the same size. */
    font: 700 min(var(--title-3), 5.4cqi) / 1 var(--display);
  }
  a:hover > :global(:first-child) {
    filter: brightness(1.15);
  }
  a:hover h2 {
    color: var(--beam);
  }
  @media (max-width: 40rem) {
    h2 {
      right: 0.25rem;
      bottom: var(--space-2);
      left: 0.625rem;
    }
  }
</style>
