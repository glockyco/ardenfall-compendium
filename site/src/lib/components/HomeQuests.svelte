<script lang="ts">
  import type { Photo } from "#lib/full/photos.ts";

  /** The way to the quests: a group of those who start them, before the low sun. */
  const { givers }: { givers: readonly Photo[] } = $props();
</script>

<a href="/quests" data-no-card>
  <h2>Quests</h2>
  <span>
    {#each givers as { src, srcset } (src)}
      <img
        {src}
        {srcset}
        sizes="(max-width: 48rem) 60vw, 22rem"
        alt=""
        loading="lazy"
        decoding="async"
      />
    {/each}
  </span>
</a>

<style>
  a {
    position: relative;
    display: block;
    height: 100%;
    min-height: 18rem;
    overflow: hidden;
    clip-path: var(--chipped);
    background: linear-gradient(
      160deg,
      color-mix(in srgb, var(--crimson) 82%, var(--accent)),
      var(--crimson) 45%,
      color-mix(in srgb, var(--crimson) 45%, var(--ground))
    );
    color: var(--ink);
    text-decoration: none;
  }
  /* The cut edge hides an outline outside, so it lies inside and over the figures. */
  a:focus-visible {
    outline: none;
  }
  a:focus-visible::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 5;
    outline: 3px solid var(--beam);
    outline-offset: -6px;
  }
  h2 {
    position: absolute;
    top: var(--inset);
    left: var(--inset);
    z-index: 4;
    font: var(--font-poster);
  }
  a:hover h2 {
    color: var(--beam);
  }
  span {
    position: absolute;
    inset: 0;
    container-type: size;
  }
  span::before {
    content: "";
    position: absolute;
    bottom: -14cqh;
    left: 50%;
    width: min(92cqw, 100cqh);
    aspect-ratio: 1;
    border-radius: 50%;
    background: linear-gradient(var(--paint-dusk), var(--paint-dusk-deep) 85%);
    translate: -50% 0;
    transition: filter var(--calm);
  }
  a:hover span::before {
    filter: brightness(1.12);
  }
  /* Three of them fill a narrow tile, and all five a wide one. */
  img {
    --tall: min(74cqh, 62cqw);
    position: absolute;
    bottom: 0;
    left: 50%;
    max-width: none;
    width: auto;
    height: calc(var(--tall) * var(--size));
    translate: calc(-50% + var(--tall) * var(--aside)) 0;
    filter: drop-shadow(0 0 0.7rem color-mix(in srgb, var(--ground-deep) 55%, transparent));
  }
  img:nth-child(1) {
    --size: 1;
    --aside: 0;
    z-index: 3;
  }
  img:nth-child(2) {
    --size: 0.92;
    --aside: -0.44;
    z-index: 2;
  }
  img:nth-child(3) {
    --size: 0.98;
    --aside: 0.44;
    z-index: 2;
  }
  img:nth-child(4) {
    --size: 0.86;
    --aside: -0.82;
    z-index: 1;
  }
  img:nth-child(5) {
    --size: 0.86;
    --aside: 0.82;
    z-index: 1;
  }
  @container (min-aspect-ratio: 13 / 10) {
    img {
      --tall: min(78cqh, 41cqw);
    }
  }
  @container (max-aspect-ratio: 13 / 10) {
    img:nth-child(n + 4) {
      display: none;
    }
  }
</style>
