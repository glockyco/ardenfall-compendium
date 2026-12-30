<script lang="ts">
  import type { Fact } from "./facts.ts";
  import Facts from "./Facts.svelte";
  import type { Photo } from "./photos.ts";
  import Opening from "./Opening.svelte";
  import Title from "./Title.svelte";

  interface Props {
    name: string;
    unconfirmed: string | null;
    /** The whole creature in front of nothing. */
    figure: Photo;
    /** Where it lives, across the whole width. Without one, only the sun stands behind the figure. */
    scene: Photo | undefined;
    glance: readonly Fact[];
  }
  const { name, unconfirmed, figure, scene, glance }: Props = $props();
  /** The facts stand on both sides of the figure. */
  const middle = $derived(Math.ceil(glance.length / 2));
  const sides = $derived([glance.slice(0, middle), glance.slice(middle)]);
</script>

<header>
  <div class="backdrop" class:empty={!scene} style:--veil={scene?.veil} aria-hidden="true">
    {#if scene}<img src={scene.src} srcset={scene.srcset} sizes="100vw" alt="" />{/if}
  </div>
  <div class="title">
    <Title {name} />
    <Opening {unconfirmed} />
  </div>
  <div class="figure sun">
    <img
      style:--lift={figure.lift ?? 1}
      src={figure.src}
      srcset={figure.srcset}
      sizes="(max-width: 62rem) 90vw, 34rem"
      width={figure.width}
      height={figure.height}
      alt=""
      fetchpriority="high"
    />
  </div>
  {#each sides as side, at (at)}
    <div class={at === 0 ? "left" : "right"}><Facts facts={side} isColumn /></div>
  {/each}
</header>

<style>
  header {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template:
      "title figure ." auto
      "left figure right" 1fr / minmax(0, 1fr) minmax(0, 34rem) minmax(0, 1fr);
    column-gap: var(--space-4);
    min-height: 41rem;
    padding: var(--space-4) var(--sides) calc(var(--brush) + var(--space-3));
  }
  /* Its home in the evening. Behind the words a veil keeps them readable, also before a white sky. */
  .backdrop {
    position: absolute;
    inset: 0;
    z-index: -1;
    overflow: hidden;
  }
  .backdrop img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 55%;
    filter: brightness(0.75) saturate(0.88);
  }
  .backdrop::before {
    /*
     * It is densest behind the words. Before a bright sky the middle keeps more of it than elsewhere, and the steps
     * between are soft, so that no column of light stands behind the figure.
     */
    --words: calc(50% - 17rem);
    --middle: calc(var(--veil) * var(--veil) * 1.4);
    --fall: calc(var(--veil) - var(--middle));
    --dark: rgb(from var(--ground) r g b / var(--veil));
    --dim: rgb(from var(--ground) r g b / calc(var(--middle) + var(--fall) * 0.85));
    --faint: rgb(from var(--ground) r g b / calc(var(--middle) + var(--fall) * 0.15));
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    background:
      linear-gradient(
        90deg,
        var(--dark) var(--words),
        var(--dim) calc(var(--words) + 4.5rem),
        var(--faint) calc(var(--words) + 12.5rem),
        rgb(from var(--ground) r g b / var(--middle)) 50%,
        var(--faint) calc(100% - var(--words) - 12.5rem),
        var(--dim) calc(100% - var(--words) - 4.5rem),
        var(--dark) calc(100% - var(--words))
      ),
      color-mix(in srgb, var(--paint-violet-shade) 20%, transparent);
  }
  .empty::before {
    content: none;
  }
  .backdrop::after {
    content: "";
    position: absolute;
    inset: auto 0 -1px;
    z-index: 1;
    height: var(--brush);
    background: var(--ground);
    mask: url("../assets/brush-edge.svg") 25% 100% / auto 100% repeat-x;
  }
  .title {
    grid-area: title;
  }
  .title :global(h1) {
    /* A name wraps between its words. A long word stands over the edge of the picture. */
    overflow-wrap: normal;
  }
  .figure {
    --sun: var(--sun-creature);
    grid-area: figure;
    position: relative;
    display: grid;
    place-items: center;
  }
  .figure::before {
    width: min(100%, 29rem);
    box-shadow: 0 0 5rem 1rem color-mix(in srgb, var(--bar) 40%, transparent);
  }
  /* It reaches over the edge of the sun. */
  .figure img {
    position: relative;
    width: auto;
    height: auto;
    max-height: 37rem;
    filter: brightness(var(--lift))
      drop-shadow(0 0.6rem 1rem color-mix(in srgb, var(--ground-deep) 50%, transparent));
  }
  .left,
  .right {
    margin-top: var(--space-4);
  }
  .left {
    grid-area: left;
  }
  .right {
    grid-area: right;
    justify-self: end;
    min-width: 12rem;
  }
  /* The place stands behind the figure alone, and the facts below it on the plain ground. */
  @media (max-width: 62rem) {
    header {
      grid-template:
        "title title" auto
        "figure figure" auto
        "left right" auto / 1fr 1fr;
      min-height: 0;
      padding-bottom: 0;
    }
    .backdrop {
      grid-area: figure;
      position: relative;
      inset: auto;
      margin: var(--space-3) calc(-1 * var(--sides)) 0;
    }
    .backdrop img {
      position: absolute;
      inset: 0;
    }
    .backdrop::before {
      background: color-mix(in srgb, var(--paint-violet-shade) 20%, transparent);
    }
    .figure {
      margin: var(--space-4) 0 calc(var(--brush) + var(--space-1));
    }
    /* The sun of a flat creature stays within the picture, too. */
    .figure {
      min-height: min(74vw, 18.5rem);
    }
    .figure::before {
      width: min(68vw, 17rem);
    }
    .figure img {
      max-height: min(92vw, 28rem);
    }
    .left,
    .right {
      justify-self: stretch;
      min-width: 0;
      margin-top: 0;
    }
  }
</style>
