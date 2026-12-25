<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Piece } from "./links.ts";
  import type { Photos } from "./photos.ts";
  import Opening from "./Opening.svelte";
  import Title from "./Title.svelte";

  interface Props {
    name: string;
    opening: Piece[];
    unconfirmed: string | null;
    /** What someone is, in a few words below the name. */
    kind?: string | null;
    photos: Photos;
    /** What stands below the first sentence. */
    children?: Snippet;
  }
  const { name, opening, unconfirmed, kind = null, photos, children }: Props = $props();
  /** Someone stands in the place where a player meets them, with the face beside it. */
  const picture = $derived(photos.scene ?? photos.portrait ?? photos.cutout);
  const isCutout = $derived(picture !== undefined && picture === photos.cutout);
  const face = $derived(photos.scene ? photos.portrait : undefined);
</script>

{#snippet what()}{kind}{/snippet}

<!-- The title keeps its place whether there is a picture or not. -->
<header class:pictured={picture}>
  <div class="title">
    <Title {name} kind={kind ? what : undefined} />
  </div>
  {#if picture}
    <div class="picture" class:upright={picture.height > picture.width} class:alone={isCutout}>
      <img
        src={picture.src}
        srcset={picture.srcset}
        sizes="(max-width: 62rem) 100vw, 62vw"
        width={picture.width}
        height={picture.height}
        alt=""
        fetchpriority="high"
      />
      {#if face}
        <img
          class="face"
          src={face.src}
          srcset={face.srcset}
          sizes="14rem"
          width={face.width}
          height={face.height}
          alt=""
        />
      {/if}
    </div>
  {/if}
  <div class="lead">
    <Opening pieces={opening} {unconfirmed} />
    {@render children?.()}
  </div>
</header>

<style>
  header {
    padding: var(--space-4) var(--sides) 0;
  }
  .pictured {
    position: relative;
    display: grid;
    grid-template: auto 1fr / minmax(0, 5fr) minmax(0, 7fr);
    min-height: 33rem;
    padding-right: 0;
    padding-bottom: calc(var(--brush) + var(--space-3));
  }
  .pictured > :is(.title, .lead) {
    z-index: 2;
    padding-right: var(--space-4);
  }
  .picture {
    grid-area: 1 / 2 / span 2;
    position: relative;
    margin: calc(-1 * var(--space-4)) 0 calc(-1 * var(--brush) - var(--space-3));
    overflow: hidden;
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  /* A face lies in the upper part of an upright picture. */
  .upright > img {
    object-position: 50% 18%;
  }
  /* A figure in front of nothing stands in a soft light. */
  .alone {
    background: radial-gradient(
      circle at 50% 45%,
      color-mix(in srgb, var(--ink-soft) 40%, var(--ground)),
      var(--ground) 72%
    );
  }
  .alone > img {
    padding-top: var(--space-4);
    object-fit: contain;
    object-position: 50% 100%;
  }
  /* The ground paints over two sides of the picture: up along the text and across the end. */
  .picture::before,
  .picture::after {
    content: "";
    position: absolute;
    z-index: 1;
    background: var(--ground);
  }
  .picture::before {
    inset: 0 auto 0 -1px;
    width: var(--brush);
    mask: url("../assets/brush-side.svg") 0 40% / 100% auto repeat-y;
  }
  .picture::after {
    inset: auto 0 -1px;
    height: var(--brush);
    mask: url("../assets/brush-edge.svg") 25% 100% / auto 100% repeat-x;
  }
  .face {
    inset: auto auto calc(var(--brush) + var(--space-3)) calc(var(--brush) + var(--space-3));
    z-index: 2;
    width: 11.5rem;
    height: 14.4rem;
    clip-path: var(--chipped);
  }
  @media (max-width: 62rem) {
    .pictured {
      grid-template: none / minmax(0, 1fr);
      min-height: 0;
      padding-bottom: 0;
    }
    .pictured > :is(.title, .lead) {
      padding-right: var(--sides);
    }
    .picture {
      grid-area: auto;
      aspect-ratio: 4 / 3;
      margin: var(--space-3) 0 0 calc(-1 * var(--sides));
    }
    .picture.upright {
      aspect-ratio: 1;
    }
    .picture::before {
      display: none;
    }
    .face {
      inset: auto var(--space-3) calc(var(--brush) + var(--space-2)) auto;
      width: 7rem;
      height: 8.75rem;
    }
  }
</style>
