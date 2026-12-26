<script lang="ts">
  import type { Snippet } from "svelte";
  import CastClip from "./CastClip.svelte";
  import type { Clip, Photo } from "./photos.ts";

  interface Props {
    name: string;
    title: Snippet;
    /** Someone casts it. The effect lies in the middle of its height. */
    picture: Photo | undefined;
    clip: Clip | undefined;
    /** The game's symbol. */
    icon: string | undefined;
    /** The creature that it calls, which stands in the round instead of the symbol. */
    figure: Photo | undefined;
    children: Snippet;
  }
  /** The beginning of a page about a spell: the cast across the page, and the symbol in the round that reaches into it. */
  const { name, title, picture, clip, icon, figure, children }: Props = $props();
</script>

<header class:pictured={picture}>
  {#if picture}
    <div class="band">
      <img
        src={picture.src}
        srcset={picture.srcset}
        sizes="100vw"
        width={picture.width}
        height={picture.height}
        alt="Casting {name}"
        fetchpriority="high"
      />
      {#if clip}<CastClip {clip} {name} />{/if}
    </div>
  {/if}
  <div class="round" class:creature={figure} class:sun={figure}>
    {#if figure}<img src={figure.src} srcset={figure.srcset} sizes="14rem" alt="" />
    {:else}<img src={icon} alt="" />{/if}
  </div>
  <div class="title">{@render title()}{@render children()}</div>
</header>

<style>
  header {
    display: grid;
    --round: 11rem;
    /* The sides are columns, because the band goes over them. */
    grid-template: ". round title ." auto / var(--sides) var(--round) minmax(0, 1fr) var(--sides);
    align-items: start;
    padding-top: var(--space-4);
  }
  .pictured {
    grid-template:
      "band band band band" auto ". round title ." auto / var(--sides) var(--round)
      minmax(0, 1fr) var(--sides);
    padding-top: 0;
  }
  .band {
    grid-area: band;
    position: relative;
    display: grid;
    height: clamp(22rem, 36vw, 40rem);
    overflow: hidden;
  }
  .band > :global(:is(img, video)) {
    grid-area: 1 / 1;
    width: 100%;
    height: 100%;
    object-fit: cover;
    /* The feet and the ground effects stay above the painted edge. */
    object-position: 50% 65%;
  }
  .band::after {
    content: "";
    position: absolute;
    inset: auto 0 -1px;
    height: var(--brush);
    background: var(--ground);
    mask: url("../assets/brush-edge.svg") 25% 100% / auto 100% repeat-x;
  }
  .round {
    grid-area: round;
    position: relative;
    display: grid;
    place-items: center;
    aspect-ratio: 1;
  }
  .round:not(.creature)::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--ground);
  }
  .round:not(.creature)::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--line-control);
    mask: url("../assets/brush-ring.svg") 50% 50% / 100% no-repeat;
  }
  .round img {
    position: relative;
    z-index: 1;
    width: 54%;
    height: 54%;
    object-fit: contain;
  }
  .creature {
    --sun: var(--sun-creature);
  }
  .creature::before {
    inset: 6% 6% auto;
  }
  .creature img {
    width: 100%;
    height: 100%;
  }
  .pictured .round {
    margin-top: -2.5rem;
  }
  .title {
    grid-area: title;
    padding-left: var(--space-4);
  }
  .pictured .title {
    padding-top: var(--space-1);
  }
  @media (max-width: 62rem) {
    .band {
      height: auto;
      aspect-ratio: 2;
    }
  }
  @media (max-width: 40rem) {
    header {
      --round: 5rem;
    }
    .title {
      padding-left: var(--space-3);
    }
    .pictured .round {
      margin-top: -0.75rem;
    }
    .title :global(.opening) {
      margin-left: calc(-5rem - var(--space-3));
    }
  }
</style>
