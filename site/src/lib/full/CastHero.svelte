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
    /** The name is that of whom the pictures show, so their face can stand beside it. */
    isPerson?: boolean;
    /** What stands below the first sentence. */
    children?: Snippet;
  }
  const {
    name,
    opening,
    unconfirmed,
    kind = null,
    photos,
    isPerson = false,
    children,
  }: Props = $props();
  const picture = $derived(photos.scene ?? photos.cutout);
  const isCutout = $derived(picture !== undefined && picture === photos.cutout);
  /** In a wide scene someone can be small or look away. An upright one is taken close to them. */
  const isWide = $derived(photos.scene ? photos.scene.width > photos.scene.height : false);
  const face = $derived(isPerson && isWide ? photos.cutout : undefined);
</script>

{#snippet what()}{kind}{/snippet}

<!-- The title keeps its place whether there is a picture or not. -->
<header class:pictured={picture}>
  <div class="title">
    {#if face}
      <div class="face sun">
        <img
          src={face.src}
          srcset={face.srcset}
          sizes="8rem"
          width={face.width}
          height={face.height}
          alt=""
        />
      </div>
    {/if}
    <div class="name"><Title {name} kind={kind ? what : undefined} /></div>
  </div>
  {#if picture}
    <div class="picture" class:upright={picture.height > picture.width} class:alone={isCutout}>
      {#if isCutout}<span class="disc sun"></span>{/if}
      <img
        src={picture.src}
        srcset={picture.srcset}
        sizes="(max-width: 62rem) 100vw, 62vw"
        width={picture.width}
        height={picture.height}
        alt=""
        fetchpriority="high"
      />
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
  .title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
  }
  /* A name with a word too long for the space beside the face stands below it. */
  .name {
    flex: 1 1 min-content;
    max-width: 100%;
  }
  .sun {
    --sun: var(--sun-person);
  }
  .face {
    position: relative;
    flex: none;
    width: 7rem;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 50%;
  }
  .face::before {
    inset: 0;
  }
  .picture {
    grid-area: 1 / 2 / span 2;
    position: relative;
    margin: calc(-1 * var(--space-4)) 0 calc(-1 * var(--brush) - var(--space-3));
    overflow: hidden;
  }
  :is(.face, .picture) > img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  /* The head fills the round, because the whole figure would be too small to know again. */
  .face > img {
    inset: 6% auto auto -25%;
    width: 150%;
    height: 150%;
  }
  /* A face lies in the upper part of an upright picture. */
  .upright > img {
    object-position: 50% 18%;
  }
  /* A figure in front of nothing stands before its sun. The brush paints over the lower part of both. */
  .disc {
    position: absolute;
    inset: var(--space-4) 0 0;
  }
  .disc::before {
    left: 50%;
    height: 125%;
    transform: translateX(-50%);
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
      width: 5.5rem;
    }
  }
</style>
