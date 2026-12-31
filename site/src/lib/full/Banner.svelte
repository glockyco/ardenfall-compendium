<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Fact } from "./facts.ts";
  import Facts from "./Facts.svelte";
  import type { Piece } from "./links.ts";
  import Opening from "./Opening.svelte";
  import type { Photo } from "./photos.ts";
  import Title from "./Title.svelte";

  /**
   * The opening of a page about someone or something: a picture across the whole width, and before it the figure in the
   * round of its sun. Something with only a symbol has that there. The name and the facts beside it start on the same
   * line on every page.
   */
  interface Props {
    name: string;
    opening?: readonly Piece[];
    unconfirmed?: string | null | undefined;
    figure?: Photo | undefined;
    /** Whose sun it is. */
    kind?: "person" | "creature" | "thing";
    /** The game's symbol, for something without a figure. */
    icon?: string | undefined;
    /** A spell is no thing, so its symbol stands in a painted ring instead of a sun. */
    isRing?: boolean;
    /** An achievement has a round icon, which fills its ring. */
    isMedal?: boolean;
    scene?: Photo | undefined;
    /** Without a picture behind it, the figure can be as large as the creature on its page. */
    isLarge?: boolean;
    /** Whether the picture needs more height, such as someone who casts a spell. The round then covers less of it. */
    isTall?: boolean;
    /** What the picture shows, where the text doesn't say it. */
    alt?: string | undefined;
    /** What lies over the picture, such as a film. */
    over?: Snippet | undefined;
    glance?: readonly Fact[];
    /** What stands right below the name. */
    what?: Snippet | undefined;
    /** What stands below the first sentence. */
    children?: Snippet | undefined;
    /** What stands below the facts, such as for whom the numbers are. */
    after?: Snippet | undefined;
  }
  const {
    name,
    opening = [],
    unconfirmed,
    figure,
    kind = "person",
    icon,
    isRing = false,
    isMedal = false,
    scene,
    isLarge = false,
    isTall = false,
    alt = "",
    over,
    glance = [],
    what,
    children,
    after,
  }: Props = $props();
</script>

<header class={kind} class:tall={isTall} class:large={isLarge} class:bare={!scene}>
  {#if scene}
    <div class="scene">
      <img
        src={scene.src}
        srcset={scene.srcset}
        sizes="100vw"
        {alt}
        style:object-position={scene.focus === undefined ? undefined : `50% ${scene.focus}%`}
      />
      {@render over?.()}
    </div>
  {/if}
  <div class="row">
    {#if figure}
      <div class="figure sun">
        <img
          class:across={figure.isAcross}
          style:--lift={figure.lift}
          src={figure.src}
          srcset={figure.srcset}
          sizes="(max-width: 62rem) 8rem, 24rem"
          width={figure.width}
          height={figure.height}
          alt=""
          fetchpriority="high"
        />
      </div>
    {:else if icon}
      <div class="figure symbol" class:sun={!isRing} class:ring={isRing} class:medal={isMedal}>
        <img src={icon} alt="" />
      </div>
    {/if}
    <div class="title"><Title {name} kind={what} /></div>
    <div class="text">
      {#if opening.length > 0 || unconfirmed}<Opening pieces={opening} {unconfirmed} />{/if}
      {@render children?.()}
      {#if glance.length > 0}<Facts facts={glance} />{/if}
      {@render after?.()}
    </div>
  </div>
</header>

<style>
  .scene {
    position: relative;
    display: grid;
    /* Without it the row is as high as the whole picture, and the band shows its top instead of its middle. */
    grid-template-rows: 100%;
    /* It grows with the window, so that the same part of the picture shows and nobody loses their head. */
    height: max(21rem, 26vw);
    overflow: hidden;
  }
  .tall .scene {
    height: clamp(22rem, 36vw, 40rem);
  }
  .scene > :global(:is(img, video)) {
    grid-area: 1 / 1;
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: brightness(0.88) saturate(0.94);
  }
  /* The feet and what lies on the ground stay above the painted edge. */
  .tall .scene > :global(:is(img, video)) {
    object-position: 50% 65%;
    filter: none;
  }
  .scene::after {
    content: "";
    position: absolute;
    inset: auto 0 -1px;
    height: var(--brush);
    background: var(--ground);
    mask: url("../assets/brush-edge.svg") 25% 100% / auto 100% repeat-x;
  }
  /* The columns of `Page`: the figure has four of them, and the text the rest. */
  .row {
    display: grid;
    grid-template:
      "figure title" auto "figure text" 1fr / calc(
        (100% - 11 * var(--space-5)) / 3 + 3 * var(--space-5)
      )
      minmax(0, 1fr);
    column-gap: var(--space-5);
    padding: 0 var(--sides);
  }
  .bare .row {
    padding-top: var(--space-4);
  }
  .figure {
    --sun: var(--sun-person);
    grid-area: figure;
    position: relative;
    align-self: start;
    width: min(100%, 21rem);
    aspect-ratio: 1 / 1.12;
    margin-top: -10rem;
  }
  .creature .figure {
    --sun: var(--sun-creature);
  }
  .thing .figure {
    --sun: var(--sun-thing);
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
    filter: drop-shadow(0 0.6rem 1rem color-mix(in srgb, var(--ground-deep) 45%, transparent));
  }
  /* Someone is cut at the waist, so the picture ends in the round of the sun. The head reaches over it. */
  .person .figure:not(.symbol) {
    overflow: hidden;
    border-radius: 0 0 999px 999px;
  }
  .person .figure:not(.symbol) img {
    scale: 1.08;
    transform-origin: 50% 100%;
  }
  .thing .figure:not(.symbol) img {
    object-position: 50% 50%;
    scale: 1.06;
  }
  /* Its box is as slim as the thing itself, or an unseen corner would lie over the name and take its clicks. */
  .figure .across {
    width: auto;
    margin: auto;
    rotate: 40deg;
    scale: 1.32;
    /* As large as here, half of the light that it needs in a row keeps its colors. */
    filter: brightness(calc((1 + var(--lift)) / 2))
      drop-shadow(0 0.6rem 1rem color-mix(in srgb, var(--ground-deep) 45%, transparent));
  }
  .symbol {
    width: min(100%, 17rem);
    aspect-ratio: 1;
    margin-top: -4rem;
  }
  .symbol img {
    inset: 21%;
    width: 58%;
    height: 58%;
  }
  .ring {
    border-radius: 50%;
    background: var(--ground);
  }
  .ring::before {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--line-control);
    mask: url("../assets/brush-ring.svg") 50% 50% / 100% no-repeat;
  }
  .medal img {
    inset: 13%;
    width: 74%;
    height: 74%;
    border-radius: 50%;
  }
  .tall .symbol {
    margin-top: -2.5rem;
  }
  .bare .figure {
    margin-top: 0;
  }
  /* Nothing lies behind it, so the thing itself fills the room and reaches far over its sun. */
  .large .row {
    padding-top: var(--space-5);
  }
  .large .figure {
    width: min(100%, 22.5rem);
    aspect-ratio: 1 / 1;
  }
  .large .figure::before {
    left: 6%;
    bottom: 6%;
    width: 88%;
  }
  .large .figure:not(.symbol) img {
    scale: 1.1;
  }
  .large .figure:not(.symbol) .across {
    scale: 1.36;
  }
  .title {
    /* The name measures its letters by this room. */
    container-type: inline-size;
    grid-area: title;
    padding-top: var(--space-2);
  }
  .text {
    grid-area: text;
  }
  /* Name and facts stand in the middle of the figure. */
  @media (min-width: 62.01rem) {
    .large .row {
      grid-template-areas: "figure ." "figure title" "figure text" "figure .";
      grid-template-rows: 1fr auto auto 1fr;
    }
    .large .title {
      padding-top: 0;
    }
  }
  /* Beside the face stands only the name. What a reader has to read takes the whole width. */
  @media (max-width: 62rem) {
    .scene {
      height: 13rem;
    }
    .tall .scene {
      height: auto;
      aspect-ratio: 2;
    }
    .row {
      --figure: 7.5rem;
      grid-template: "figure title" auto "text text" auto / var(--figure) minmax(0, 1fr);
      column-gap: var(--space-3);
    }
    .row:not(:has(.figure)) {
      --figure: 0;
      column-gap: 0;
    }
    .figure {
      width: 7.5rem;
      margin-top: -3.25rem;
    }
    .symbol {
      width: 6rem;
      margin-top: -1.5rem;
    }
    .tall .symbol {
      margin-top: -0.75rem;
    }
    .row:has(.symbol) {
      --figure: 6rem;
    }
    .title {
      padding-top: var(--space-1);
    }
  }
  @media (max-width: 22.5rem) {
    .row {
      --figure: 6rem;
      column-gap: var(--space-2);
    }
    .figure {
      width: 6rem;
    }
  }
</style>
