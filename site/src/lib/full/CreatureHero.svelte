<script lang="ts">
  import type { Snippet } from "svelte";
  import FactList, { type Fact } from "./FactList.svelte";
  import type { Piece } from "./links.ts";
  import type { Photo } from "./photos.ts";
  import Opening from "./Opening.svelte";
  import Title from "./Title.svelte";

  interface Props {
    name: string;
    opening: Piece[];
    unconfirmed: string | null;
    /** The whole creature in front of nothing. */
    figure: Photo;
    /** A place where it lives, which stands dark behind it. */
    home: Photo | undefined;
    glance: readonly Fact[];
    /** What stands right below the name. */
    kind?: Snippet;
  }
  const { name, opening, unconfirmed, figure, home, glance, kind }: Props = $props();
  /** The facts stand on both sides of the figure. */
  const middle = $derived(Math.ceil(glance.length / 2));
  const sides = $derived([glance.slice(0, middle), glance.slice(middle)]);
</script>

<header>
  <div class="backdrop" aria-hidden="true">
    {#if home}<img src={home.src} srcset={home.srcset} sizes="100vw" alt="" />{/if}
  </div>
  <div class="title">
    <Title {name} {kind} />
    <Opening pieces={opening} {unconfirmed} />
  </div>
  <img
    class="figure"
    style:--lift={figure.lift ?? 1}
    src={figure.src}
    srcset={figure.srcset}
    sizes="(max-width: 62rem) 90vw, 34rem"
    width={figure.width}
    height={figure.height}
    alt=""
    fetchpriority="high"
  />
  {#each sides as side, at (at)}
    <div class={at === 0 ? "left" : "right"}><FactList facts={side} isColumn /></div>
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
  /* The place is out of focus, and dark behind the creature and the words, so that both stand out from it. */
  .backdrop {
    position: absolute;
    inset: 0;
    z-index: -1;
    overflow: hidden;
    background: radial-gradient(
      ellipse 40% 60% at 50% 50%,
      color-mix(in srgb, var(--ink-soft) 40%, var(--ground)),
      var(--ground)
    );
  }
  .backdrop img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: blur(10px) brightness(0.6) saturate(0.8);
    scale: 1.08;
  }
  .backdrop::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    background:
      radial-gradient(
        ellipse 24% 62% at 50% 48%,
        color-mix(in srgb, var(--ground-deep) 94%, transparent) 35%,
        transparent
      ),
      linear-gradient(
        90deg,
        color-mix(in srgb, var(--ground) 88%, transparent) 12%,
        color-mix(in srgb, var(--ground) 25%, transparent) 42% 58%,
        color-mix(in srgb, var(--ground) 88%, transparent) 88%
      );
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
    grid-area: figure;
    align-self: center;
    justify-self: center;
    width: auto;
    max-width: 100%;
    height: auto;
    max-height: 37rem;
    /* A light that follows the outline, which a dark creature needs as much as a pale one. */
    filter: brightness(var(--lift))
      drop-shadow(0 0 1.75rem color-mix(in srgb, var(--ink-soft) 60%, transparent));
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
      background: radial-gradient(
        circle at 50% 46%,
        color-mix(in srgb, var(--ground-deep) 94%, transparent) 25%,
        transparent 75%
      );
    }
    .figure {
      max-height: min(92vw, 28rem);
      margin: var(--space-4) 0 calc(var(--brush) + var(--space-1));
    }
    .left,
    .right {
      justify-self: stretch;
      min-width: 0;
      margin-top: 0;
    }
  }
</style>
