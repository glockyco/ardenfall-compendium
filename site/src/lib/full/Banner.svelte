<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Fact } from "./facts.ts";
  import FactList from "./FactList.svelte";
  import type { Piece } from "./links.ts";
  import Opening from "./Opening.svelte";
  import type { Photo } from "./photos.ts";
  import Title from "./Title.svelte";

  /**
   * The opening of a page about someone who has a place of their own: that place across the whole width, and before it
   * they themselves in the round of their sun. Something with only a symbol has that in a painted ring. Without either,
   * the picture stands above the name alone.
   */
  interface Props {
    name: string;
    opening: readonly Piece[];
    unconfirmed?: string | null | undefined;
    figure?: Photo | undefined;
    /** The game's symbol, for something without a figure. */
    icon?: string | undefined;
    scene: Photo | undefined;
    /** What the picture shows, where the text doesn't say it. */
    alt?: string | undefined;
    /** What lies over the picture, such as a film. */
    over?: Snippet | undefined;
    glance?: readonly Fact[];
    /** What stands right below the name. */
    kind?: Snippet | undefined;
    /** What stands below the first sentence. */
    children?: Snippet | undefined;
  }
  const {
    name,
    opening,
    unconfirmed,
    figure,
    icon,
    scene,
    alt = "",
    over,
    glance = [],
    kind,
    children,
  }: Props = $props();
</script>

<header class:symbol={!figure && icon} class:plain={!figure && !icon} class:bare={!scene}>
  <div class="scene">
    {#if scene}<img src={scene.src} srcset={scene.srcset} sizes="100vw" {alt} />{/if}
    {@render over?.()}
  </div>
  {#if figure}
    <div class="figure sun">
      <img
        src={figure.src}
        srcset={figure.srcset}
        sizes="(max-width: 62rem) 8rem, 22rem"
        width={figure.width}
        height={figure.height}
        alt=""
        fetchpriority="high"
      />
    </div>
  {:else if icon}
    <div class="figure"><img src={icon} alt="" /></div>
  {/if}
  <div class="title"><Title {name} {kind} /></div>
  <div class="text">
    <Opening pieces={opening} {unconfirmed} />
    {@render children?.()}
    {#if glance.length > 0}<FactList facts={glance} isEven />{/if}
  </div>
</header>

<style>
  /* The sides are columns, because the picture goes over them. */
  header {
    --figure: 21rem;
    --gap: var(--space-5);
    position: relative;
    display: grid;
    grid-template:
      "scene scene scene scene" 21rem
      ". figure title ." auto
      ". figure text ." 1fr / var(--sides) var(--figure) minmax(0, 1fr) var(--sides);
  }
  .plain {
    --gap: 0rem;
    grid-template:
      "scene scene scene" 26rem ". title ." auto ". text ." auto / var(--sides) minmax(0, 1fr)
      var(--sides);
  }
  .bare {
    grid-template-rows: 10rem auto 1fr;
  }
  .scene {
    grid-area: scene;
    position: relative;
    display: grid;
    overflow: hidden;
  }
  .scene > :global(:is(img, video)) {
    grid-area: 1 / 1;
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: brightness(0.88) saturate(0.94);
  }
  .scene::after {
    content: "";
    position: absolute;
    inset: auto 0 -1px;
    height: var(--brush);
    background: var(--ground);
    mask: url("../assets/brush-edge.svg") 25% 100% / auto 100% repeat-x;
  }
  .bare .scene::after {
    content: none;
  }
  .figure {
    --sun: var(--sun-person);
    grid-area: figure;
    position: relative;
    align-self: start;
    aspect-ratio: 1 / 1.12;
    margin-top: -10rem;
    overflow: hidden;
    border-radius: 0 0 999px 999px;
  }
  .figure::before {
    bottom: 0;
    left: 0;
    width: 100%;
  }
  .figure img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: 50% 100%;
    scale: 1.08;
    transform-origin: 50% 100%;
    filter: drop-shadow(0 0.6rem 1rem rgb(24 7 10 / 45%));
  }
  .title {
    grid-area: title;
    padding: var(--space-2) 0 0 var(--gap);
  }
  .text {
    grid-area: text;
    padding-left: var(--gap);
  }
  .symbol {
    --figure: 11rem;
    --gap: var(--space-4);
  }
  .symbol .figure {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    margin-top: -2.5rem;
    border-radius: 50%;
    background: var(--ground);
  }
  .symbol .figure::before {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--line-control);
    mask: url("../assets/brush-ring.svg") 50% 50% / 100% no-repeat;
  }
  .symbol .figure img {
    position: relative;
    width: 54%;
    height: 54%;
    object-position: 50% 50%;
    scale: 1;
    filter: none;
  }
  /* Beside the face stands only the name. What a reader has to read takes the whole width. */
  @media (max-width: 62rem) {
    header {
      --figure: 7.5rem;
      --gap: var(--space-3);
      grid-template:
        "scene scene scene scene" 13rem
        ". figure title ." auto
        ". text text ." auto / var(--sides) var(--figure) minmax(0, 1fr) var(--sides);
    }
    .plain {
      --gap: 0rem;
      grid-template:
        "scene scene scene" 14rem ". title ." auto ". text ." auto / var(--sides) minmax(0, 1fr)
        var(--sides);
    }
    .symbol {
      --figure: 5rem;
    }
    .bare {
      grid-template-rows: 4rem auto auto;
    }
    .figure {
      margin-top: -3.25rem;
    }
    .symbol .figure {
      margin-top: -0.75rem;
    }
    .title {
      padding-top: var(--space-1);
    }
    .text {
      padding-left: 0;
    }
  }
</style>
