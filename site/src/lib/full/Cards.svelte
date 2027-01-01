<script lang="ts">
  import type { CardItem } from "./cards.ts";
  import { mapTie } from "./maptie.svelte.ts";
  import { kinds } from "./marks.ts";
  import Show from "./Show.svelte";

  interface Props {
    items: readonly CardItem[];
    /** Whether it stands beside the name on a phone, where a long list is easier to scan that way. */
    isSlim?: boolean;
    /** Whether a few photos take the room of many, up to three to a line and one below the other on a phone. */
    isLarge?: boolean;
    /** Whether they stand in the column beside a map, up to three to a line. */
    isBeside?: boolean;
    /** The level of the names, one below the heading of the list. Those that lead to parts of the page are none. */
    heading?: "p" | "h2" | "h3" | "h4";
  }
  const {
    items,
    isSlim = false,
    isLarge = false,
    isBeside = false,
    heading = "h3",
  }: Props = $props();
  const tie = mapTie();
  /** One colour for each kind, so that a reader sees on every page what someone or something is. */
  const SUNS: Record<string, string> = { creatures: "--sun-creature", finds: "--sun-thing" };
  const drawingOf = (id: string) => kinds.find((kind) => kind.id === id)!;
</script>

<div class="cards">
  <ul class:slim={isSlim} class:large={isLarge} class:beside={isBeside}>
    {#each items as item, at (item.id ?? item.href)}
      {@const { id, name, href, line, when, picture, isCutout, icon, kind, emblem } = item}
      <li
        {id}
        class="card"
        class:chosen={id !== undefined && id === tie?.chosen}
        class:pointed={id !== undefined && tie?.isPointed([id])}
        {@attach id !== undefined && tie?.on([id])}
        class:scene={picture && !isCutout && picture.width > picture.height}
        class:bust={picture && isCutout && !SUNS[kind]}
        class:drawn={!picture}
        class:ringed={!picture && !icon}
        data-no-card={picture && !isCutout && picture.width > picture.height ? "" : undefined}
        style:--sun="var({SUNS[kind] ?? '--sun-person'})"
      >
        <div class="figure sun">
          {#if picture}
            <img
              class="picture"
              class:across={picture.isAcross}
              style:--lift={picture.lift}
              style:--sky={picture.sky}
              src={picture.src}
              srcset={picture.srcset}
              sizes={isSlim
                ? "(max-width: 40rem) 5rem, 12rem"
                : isCutout
                  ? "(max-width: 40rem) 42vw, 12rem"
                  : isLarge
                    ? `(max-width: 40rem) 92vw, ${items.length < 3 ? 42 : 28}rem`
                    : at < 2
                      ? `(max-width: 40rem) 92vw, ${items.length === 5 ? 50 : 42}rem`
                      : "(max-width: 40rem) 45vw, 22rem"}
              alt=""
              loading="lazy"
            />
          {:else if icon}<img src={icon} alt="" loading="lazy" />
          {:else}
            {@const { tone, drawing } = drawingOf(kind)}
            <svg viewBox="0 0 16 16" aria-hidden="true" style:fill="var({tone})">
              <path d={drawing} fill-rule="evenodd" />
            </svg>
          {/if}
        </div>
        {#if emblem}<img class="emblem" src={emblem} alt="" loading="lazy" />{/if}
        <div class="text">
          <svelte:element this={heading} class="name">
            <a {href}>{name}</a>
          </svelte:element>
          <!-- The whole card is the link, so its line holds none. -->
          {#if line}<p>{line}</p>{/if}
          {#if when}<p>{when}</p>{/if}
        </div>
        <!-- It lies above the link, which spans the card. -->
        {#if id && tie?.has(id)}<div class="show"><Show {id} {name} /></div>{/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  .cards {
    container-type: inline-size;
  }
  /* The cards of a kind are equally wide on every page, with six in the longest line. A last line that isn't full
     stays so. */
  ul {
    display: grid;
    /* The same columns as those of the page: two of its twelve for each card. */
    /* A page with a few more of them can ask for a longer line. */
    /* Whoever puts several lists into one row says how many columns this one has. */
    grid-template-columns: repeat(
      var(--cards, auto-fill),
      minmax(
        min(
          max(
            var(--least, 9rem),
            (100% - (var(--most, 6) - 0.999) * var(--gap, var(--between, var(--space-5)))) /
              var(--most, 6)
          ),
          45%
        ),
        1fr
      )
    );
    gap: var(--space-4) var(--gap, var(--between, var(--space-5)));
  }
  /* Below the map of a narrow window they have the whole width, as all others do. */
  @media (min-width: 62.01rem) {
    .beside {
      --most: 3;
      --between: var(--space-3);
    }
  }
  @media (max-width: 62rem) {
    ul {
      --between: 1.25rem;
    }
  }
  /* The figure stands free before a painted sun, as the creature does on the poster of the quest. */
  .card {
    position: relative;
    isolation: isolate;
    /* Without a width, Safari makes a card as wide as the list when its button appears. */
    width: 100%;
    text-align: center;
  }
  /*
   * The figures of a line end at one height, so the names begin at one. A name and its facts stay together, however many
   * lines the names beside it have. The space below a card is its own, because the rows inside it have none between them.
   */
  ul:not(:has(.scene)) {
    row-gap: 0;
    margin-bottom: calc(-1 * var(--space-4));
  }
  ul:not(:has(.scene)) > .card {
    display: grid;
    grid-template-rows: subgrid;
    grid-row: span 2;
    padding-bottom: var(--space-4);
  }
  .figure {
    position: relative;
    display: grid;
    place-items: center;
    width: min(100%, 11.5rem);
    aspect-ratio: 1 / 1.08;
    margin: 0 auto;
  }
  .figure::before {
    bottom: 0;
    left: 50%;
    width: 88%;
    translate: -50% 0;
    transition: filter var(--quick);
  }
  .card:has(a:hover) .figure::before {
    filter: brightness(1.25);
  }
  /* The same areas as those of a row. */
  .card:not(.scene)::before {
    content: "";
    position: absolute;
    inset: -0.5rem -0.5rem calc(var(--space-4) - var(--space-2));
    z-index: -1;
    background: var(--area, transparent);
    clip-path: var(--chipped);
    transition: background var(--quick);
  }
  .card.pointed {
    --area: var(--panel);
  }
  .card.chosen {
    --area: var(--lit);
  }
  .picture {
    position: absolute;
    inset: 0 0 7%;
    width: 100%;
    height: 93%;
    object-fit: contain;
    object-position: 50% 100%;
    filter: drop-shadow(0 0.5rem 0.6rem color-mix(in srgb, var(--ground-deep) 55%, transparent));
  }
  /* As in a row, something slim lies across its sun. */
  .picture.across {
    inset: 50% auto auto 50%;
    width: auto;
    height: 125%;
    max-width: none;
    translate: -50% -48%;
    rotate: 40deg;
    filter: brightness(var(--lift))
      drop-shadow(0 0.5rem 0.6rem color-mix(in srgb, var(--ground-deep) 55%, transparent));
  }
  /* Someone is cut at the waist, so the picture ends in the round of the sun. The head reaches over it. */
  .bust .figure {
    width: min(88%, 10.1rem);
    aspect-ratio: 1 / 1.14;
    overflow: hidden;
    border-radius: 0 0 999px 999px;
  }
  .bust .figure::before {
    width: 100%;
  }
  .bust .picture {
    inset: 0;
    height: 100%;
    scale: 1.1;
    transform-origin: 50% 100%;
  }
  /* What has only the drawing of its kind gets the ring of the endings. */
  .ringed .figure::before {
    background: var(--line-control);
    mask: url("../assets/brush-ring.svg") 50% 50% / 100% no-repeat;
  }
  /* In the middle of its sun, which stands on the lower edge of the figure and takes 88% of its width. */
  .drawn .figure > :is(img, svg) {
    position: absolute;
    bottom: calc(44% / 1.08);
    left: 50%;
    width: 52%;
    aspect-ratio: 1;
    object-fit: contain;
    translate: -50% 50%;
  }
  /* The way to the map lies at the lower edge of the figure, however wide the card is, and ends above the name. */
  .figure,
  .show {
    grid-area: 1 / 1;
  }
  .show {
    position: relative;
    z-index: 1;
    align-self: end;
    justify-self: center;
    translate: 3.25rem 0.25rem;
    background: var(--ground-deep);
    clip-path: var(--chipped);
  }
  .text {
    padding: var(--space-2) 0 0;
  }
  .name {
    container-type: inline-size;
    font: var(--font-tile);
  }
  /* As high as a finger or a pointer needs. */
  a {
    display: inline-block;
    padding-block: 0.125rem;
    color: var(--ink);
    text-decoration: none;
  }
  a::after {
    content: "";
    position: absolute;
    inset: 0;
  }
  a:hover {
    color: var(--beam);
  }
  a:focus-visible {
    outline: none;
  }
  a:focus-visible::after {
    outline: 3px solid var(--beam);
    outline-offset: 3px;
    border-radius: 2px;
  }
  p:not(.name) {
    /* The line lies above the link, which spans the card, and lets clicks through to it. */
    position: relative;
    z-index: 1;
    margin-top: 0.075rem;
    pointer-events: none;
    color: var(--ink-soft);
    font: var(--font-small);
    text-wrap: balance;
  }

  /* A place has a photo, which holds the name as on the first page of the site. */
  ul:has(.scene) {
    --most: 4;
    grid-template-columns: repeat(var(--most), minmax(0, 1fr));
    gap: var(--space-1);
  }
  /*
   * Photos are equally wide: three to a line where their number allows it, and else four. Only where a place in the last
   * line would stay empty, the first one or two are wider. In a list of places those are the towns, where most of what a
   * player looks for is. A wide one is as high as those next to it.
   */
  ul:not(.large):has(.scene) > .card:only-child {
    grid-column: span 2;
    aspect-ratio: 3.03;
  }
  @container (min-width: 58rem) {
    ul:not(.large):has(.scene):has(> .card:nth-child(2):last-child) {
      --most: 2;
    }
    ul:not(.large):has(.scene):has(> .card:nth-child(3n):last-child):not(
        :has(> .card:nth-child(4n):last-child)
      ),
    ul:not(.large):has(.scene):has(> .card:nth-child(5):last-child) {
      --most: 3;
    }
    ul:not(.large):has(.scene):has(> .card:nth-child(2):last-child) > .card {
      aspect-ratio: 3.03;
    }
    /* Of thirteen, which three lines of four would leave alone, the first one takes four places. */
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(12n + 13),
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(12n + 17) {
      grid-area: span 2 / span 2;
      aspect-ratio: auto;
    }
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(5),
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(12n + 7),
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(12n + 11),
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(12n + 10),
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(12n + 10) + .card,
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(12n + 14),
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(12n + 14) + .card {
      grid-column: span 2;
      aspect-ratio: 3.03;
    }
  }
  @container (min-width: 34rem) and (max-width: 57.99rem) {
    ul:has(.scene) {
      --most: 3;
    }
    ul:not(.large):has(.scene):is(
        :has(> .card:nth-child(2):last-child),
        :has(> .card:nth-child(4):last-child)
      ) {
      --most: 2;
    }
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(3n + 7) {
      grid-column: 1 / -1;
      aspect-ratio: 4;
    }
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(3n + 5) {
      grid-column: span 2;
      aspect-ratio: 3.03;
    }
  }
  /* Beside a map, a single one is as wide as a list and needs some height. */
  @container (max-width: 57.99rem) {
    ul:not(.large):has(.scene) > .card:only-child {
      grid-column: 1 / -1;
      aspect-ratio: var(--alone, 16 / 9);
    }
  }
  @container (max-width: 33.99rem) {
    ul:has(.scene) {
      --most: 2;
    }
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(2n + 1) {
      grid-column: 1 / -1;
      aspect-ratio: 3.03;
    }
  }
  .scene {
    display: grid;
    align-items: end;
    aspect-ratio: 3 / 2;
    overflow: hidden;
    clip-path: var(--chipped);
    text-align: left;
  }
  .scene .figure {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    aspect-ratio: auto;
  }
  .scene .figure::before {
    inset: 40% 0 0;
    z-index: 1;
    width: 100%;
    aspect-ratio: auto;
    border-radius: 0;
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--area, var(--ground-deep)) 88%, transparent) 25%,
      transparent
    );
    translate: none;
  }
  /* An empty sky stands out over the upper edge, so that the place fills the tile. */
  .scene .picture {
    inset: auto 0 0;
    height: calc(100% / (1 - var(--sky, 0)));
    object-fit: cover;
    filter: none;
    transition: filter var(--calm);
  }
  .scene:has(a:hover) .picture {
    filter: brightness(1.18);
  }
  /* Two alone share the whole width. */
  .large:has(.scene) {
    grid-template-columns: repeat(
      auto-fit,
      minmax(min(max(20rem, (100% - 0.75rem) / 3), 100%), 1fr)
    );
  }
  /* Three with nothing but a name stay in one row, where two columns would leave the last one alone. */
  @container (min-width: 40.4rem) and (max-width: 60.74rem) {
    .large:has(> .scene:nth-child(3n):last-child):not(:has(.emblem)) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  /* Four stand in two lines, and of five the first one is wider, so that no line has an empty place. */
  @container (min-width: 60.75rem) {
    .large:has(> .scene:nth-child(5):last-child) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .large:has(> .scene:nth-child(4):last-child) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .large > .scene:first-child:nth-last-child(5) {
      grid-column: span 2;
      aspect-ratio: 3.03;
    }
  }
  @container (min-width: 40.4rem) and (max-width: 60.74rem) {
    .large > .scene:first-child:nth-last-child(5) {
      grid-column: 1 / -1;
      aspect-ratio: 3.03;
    }
  }
  @media (min-width: 40.01rem) {
    .large > .scene:only-child {
      width: calc((100% - 0.375rem) / 2);
    }
  }
  /* The emblem stands before the name and its line. */
  .emblem {
    z-index: 1;
    width: 3.5rem;
    height: 3.5rem;
    margin: 0 0 var(--space-3) var(--space-3);
    object-fit: contain;
  }
  /* Without an emblem the text has the whole width, or a short line would make the name small. */
  .large > .scene:has(.emblem) {
    grid-template-columns: auto minmax(0, 1fr);
  }
  /* No position, because the link has to span the photo and not the text. */
  .scene .text {
    z-index: 1;
    padding: 0 var(--space-3) var(--space-3);
  }
  /* A place without a photo keeps the shape of the others, with its mark in the middle. */
  ul:has(.scene) .drawn {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    aspect-ratio: 3 / 2;
    background: var(--panel);
    clip-path: var(--chipped);
    text-align: left;
  }
  ul:has(.scene) .drawn .figure {
    width: auto;
    margin: 0;
    aspect-ratio: auto;
  }
  ul:has(.scene) .drawn .figure::before {
    content: none;
  }
  ul:has(.scene) .drawn .figure > :is(img, svg) {
    bottom: 50%;
    width: 3rem;
  }
  ul:has(.scene) .drawn .text {
    padding: 0 var(--space-3) var(--space-3);
  }
  ul:has(.scene) .show {
    position: absolute;
    top: 0.75rem;
    right: 0.75rem;
    translate: none;
  }
  /*
   * On every picture it would be the first thing to see. With a mouse it shows once the reader is at the card, and for a
   * finger it is small.
   */
  @media (hover: hover) {
    .show {
      opacity: 0;
      transition: opacity var(--quick);
    }
    .card:is(:hover, :focus-within, .pointed, .chosen) .show {
      opacity: 1;
    }
  }
  @media (hover: none) {
    .show :global(.sign) {
      width: 2.25rem;
      height: 2.25rem;
    }
    .show :global(.sign span) {
      display: none;
    }
  }
  /* A long name may use some of the space between two cards, so that it stays in one line. */
  ul:not(:has(.scene)) .name {
    margin-inline: -0.5rem;
  }
  /* On a photo it stands like a heading. */
  .scene .name,
  ul:has(.scene) .drawn .name {
    font: var(--font-group);
  }
  .scene p:not(.name) {
    color: var(--ink);
  }
  .scene a:focus-visible::after {
    outline-offset: -6px;
  }
  @media (max-width: 40rem) {
    ul:not(.large):has(.scene) .name {
      font: var(--font-tile);
    }
    /* Two photos stand side by side with the names below them, because a long name would cover the place. */
    ul:not(.large):has(.scene) {
      gap: var(--space-3) var(--space-2);
    }
    ul:not(.large) > .scene,
    ul:not(.large):has(.scene) .drawn {
      display: block;
      aspect-ratio: auto;
      overflow: visible;
      background: none;
      clip-path: none;
    }
    ul:not(.large) > .scene .figure,
    ul:not(.large):has(.scene) .drawn .figure {
      position: relative;
      inset: auto;
      width: 100%;
      height: auto;
      aspect-ratio: 4 / 3;
      overflow: hidden;
      background: var(--panel);
      clip-path: var(--chipped);
    }
    ul:not(.large) > .scene .figure::before {
      content: none;
    }
    ul:not(.large) > .scene .text,
    ul:not(.large):has(.scene) .drawn .text {
      padding: var(--space-1) 0 0;
    }
    ul:not(.large) > .scene p:not(.name) {
      color: var(--ink-soft);
    }
    ul:not(.large):has(.scene) > .card:first-child:nth-last-child(2n + 1) .figure {
      aspect-ratio: 8 / 3;
    }
    .large > .card {
      aspect-ratio: 16 / 9;
    }
    ul:has(.scene) .show {
      top: 0.5rem;
      right: 0.5rem;
    }
    .slim:not(:has(.scene)) {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
      margin-bottom: 0;
    }
    .slim:not(:has(.scene)) > .card {
      grid-template-rows: auto;
      grid-template-columns: 4.25rem minmax(0, 1fr);
      grid-row: auto;
      padding-bottom: 0;
      column-gap: var(--space-3);
      align-items: center;
      text-align: left;
    }
    .slim .figure,
    .slim .bust .figure {
      width: 4.25rem;
    }
    .slim:not(:has(.scene)) > .card > .text {
      padding: 0;
    }
    .slim p:not(.name) {
      text-wrap: pretty;
    }
    /* Beside its picture a card is a row, and its name looks like that of one. */
    .slim:not(:has(.scene)) .name {
      margin-inline: 0;
      font: var(--font-name);
    }
    .slim:not(:has(.scene)) .name a:not(:hover) {
      color: var(--link);
    }
    .slim:not(:has(.scene)) .name a {
      text-decoration-line: underline;
    }
    /* As in a row. */
    .slim:not(:has(.scene)):has(.show) > .card {
      padding-right: 3.125rem;
    }
    .slim:not(:has(.scene)) .show {
      opacity: 1;
      position: absolute;
      top: 50%;
      right: 0;
      translate: 0 -50%;
      background: none;
    }
  }
</style>
