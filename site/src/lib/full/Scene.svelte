<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Photo } from "./photos.ts";

  interface Props {
    /** A wide picture from the game. Without one, the title stands on the ground. */
    picture?: Photo | undefined;
    /** Whether the picture is lower, on a page whose text matters more than the place, such as the steps of a quest. */
    isLow?: boolean;
    /** Whether a map stands beside it. The picture then shows all of itself and ends in the ground there. */
    isBeside?: boolean;
    /** The part of the picture that has to stay in view, as CSS has it. */
    position?: string;
    /** What the picture shows. */
    alt?: string;
    /** The title of the page and what stands with it. */
    children: Snippet;
  }
  const {
    picture,
    isLow = false,
    isBeside = false,
    position = "50% 50%",
    alt = "",
    children,
  }: Props = $props();
</script>

<header class:pictured={picture} class:low={isLow} class:beside={isBeside}>
  {#if picture}
    <div class="window">
      <img
        src={picture.src}
        srcset={picture.srcset}
        sizes="100vw"
        width={picture.width}
        height={picture.height}
        {alt}
        style:object-position={position}
        fetchpriority="high"
      />
      {#if isBeside}<span class="edge"></span>{/if}
    </div>
  {/if}
  <div class="title">{@render children()}</div>
</header>

<style>
  header {
    padding: var(--space-4) var(--sides) 0;
  }
  .pictured {
    position: relative;
    display: grid;
    align-items: end;
    /* High enough to show the place, and low enough that the map or the first part below it begins in view. */
    height: clamp(16rem, 46vw, min(42rem, 60svh));
    padding-block: 0;
  }
  .low.pictured {
    /* It grows with the width of the picture, or a wide screen would cut the heads off the people in it. */
    height: clamp(14rem, 34vw, 68svh);
  }
  .window {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  /* The ground darkens the lower part for the title and paints over the edge with the brush. */
  .window::before {
    content: "";
    position: absolute;
    inset: auto 0 0;
    height: clamp(8rem, 40%, 13rem);
    background: linear-gradient(
      transparent,
      color-mix(in srgb, var(--ground) 75%, transparent) 90%
    );
  }
  .window::after {
    content: "";
    position: absolute;
    inset: auto 0 -1px;
    height: var(--brush);
    background: var(--ground);
    mask: url("../assets/brush-edge.svg") 25% 100% / auto 100% repeat-x;
  }
  .title {
    position: relative;
  }
  .pictured .title {
    padding-bottom: calc(var(--brush) * 0.6);
  }
  @media (min-width: 62.01rem) {
    .beside.pictured {
      height: auto;
      max-height: 72svh;
      aspect-ratio: 16 / 9;
    }
    /* The same brush paints over its right edge. */
    .beside .window {
      container-type: size;
    }
    .beside .edge {
      position: absolute;
      top: 0;
      right: calc(var(--brush) - 1px);
      width: 100cqh;
      height: var(--brush);
      background: var(--ground);
      mask: url("../assets/brush-edge.svg") 40% 100% / auto 100% repeat-x;
      rotate: -90deg;
      transform-origin: 100% 0;
    }
  }
  /* A phone has the title below the picture, where a long name covers nothing. */
  @media (max-width: 40rem) {
    .pictured,
    .low.pictured {
      display: block;
      height: auto;
      padding-inline: 0;
    }
    .window {
      position: relative;
      aspect-ratio: 4 / 3;
    }
    .low .window {
      aspect-ratio: 2;
    }
    .beside .window {
      aspect-ratio: 16 / 9;
    }
    .window::before {
      content: none;
    }
    .pictured .title {
      padding: var(--space-3) var(--sides) 0;
    }
  }
</style>
