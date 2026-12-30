<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import { page } from "$app/state";
  import { toMap } from "./mapover.ts";
  import { toRow } from "./torow.ts";
  import Jumps from "./Jumps.svelte";
  import ChosenRow, { type Chosen } from "./ChosenRow.svelte";

  interface Props {
    /** Across the page, before the two columns. */
    above?: Snippet | undefined;
    /** The parts of the page in their order. With many of them, links to each stand before the columns. */
    parts?: readonly { id: string; title: string }[];
    /** What a reader came for. Without a map or a side it has the whole width. */
    children?: Snippet | undefined;
    /** The map of what the text names. */
    map?: Snippet | undefined;
    /** What belongs to the map and lies below it, also while the map covers a phone. */
    under?: Snippet | undefined;
    /** Whether the map belongs to everything on the page. On a phone it then stands once, before the text. */
    isMapFirst?: boolean;
    /** Whether readers come for the map, as on the page of a place. It then has the wide column, and the text the other. */
    isMapMain?: boolean;
    /** What the map shows, for screen readers. */
    label?: string;
    /** The row that a reader has chosen on the map, by the id of its element. */
    chosen?: Chosen | undefined;
    /** Short parts beside a long list, below its map. */
    side?: Snippet | undefined;
    /** What only some readers want to know. It ends the wide column, and a phone shows it below the map. */
    rest?: Snippet | undefined;
    /**
     * Whether the map goes along with the text: it stays in view down to its end, beside which the side stands. On a phone it comes before the text.
     */
    isMapKept?: boolean;
    /** Across the page, after the two columns. */
    below?: Snippet | undefined;
  }
  /**
   * The frame of every page. It alone knows where the columns begin and end, so that all pages share the same edges:
   * twelve columns, of which the wide one takes seven and the other five.
   */
  const {
    above,
    parts = [],
    children,
    map,
    under,
    isMapFirst = false,
    isMapMain = false,
    label = "Map",
    chosen,
    side,
    rest,
    isMapKept = false,
    below,
  }: Props = $props();

  let aside = $state<HTMLElement>();
  let closer = $state<HTMLButtonElement>();
  const isOver = $derived(Boolean(map && page.state.isMapOver));

  /** On a phone the map can lie screens below the list that belongs to it. A button leads there until it is in view. */
  let isAway = $state(false);
  let root = $state<HTMLElement>();
  $effect(() => {
    if (!aside || !root) return;
    let isMapSeen = true;
    let isPageBelow = false;
    const say = () => (isAway = isPageBelow && !isMapSeen);
    const map = new IntersectionObserver((entries) => {
      isMapSeen = entries.at(-1)!.isIntersecting;
      say();
    });
    // Only the lowest part of the window counts, where the button stands. It must not cover the end of the site.
    const below = new IntersectionObserver(
      (entries) => {
        isPageBelow = entries.at(-1)!.isIntersecting;
        say();
      },
      { rootMargin: "-90% 0px 0px 0px" },
    );
    map.observe(aside);
    below.observe(root);
    return () => {
      map.disconnect();
      below.disconnect();
    };
  });

  /** While the map lies over the page, nothing else can be reached, and the page keeps its place. */
  $effect(() => {
    if (!isOver || !aside) return;
    const others: HTMLElement[] = [];
    for (let part: Element = aside; part !== document.body; part = part.parentElement!)
      for (const each of part.parentElement!.children)
        if (each !== part && each instanceof HTMLElement && !each.inert) others.push(each);
    for (const each of others) each.inert = true;
    document.documentElement.style.overflow = "hidden";
    closer?.focus({ preventScroll: true });
    return () => {
      for (const each of others) each.inert = false;
      document.documentElement.style.overflow = "";
      void back();
    };
  });
  /** Back to the row that the map shows, which can be another one than the reader came from. */
  async function back() {
    const id = chosen?.id;
    await tick();
    requestAnimationFrame(() => void toRow(id));
  }
</script>

<svelte:window onkeydown={(event) => isOver && event.key === "Escape" && history.back()} />

{#snippet mapped()}
  <aside
    bind:this={aside}
    class:over={isOver}
    aria-label={label}
    role={isOver ? "dialog" : undefined}
    aria-modal={isOver ? true : undefined}
  >
    {#if isOver}
      <div class="bar">
        <strong>{label}</strong>
        <button
          type="button"
          bind:this={closer}
          aria-label="Close the map"
          onclick={() => history.back()}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4 16 16M16 4 4 16" /></svg>
        </button>
      </div>
    {/if}
    <div class="map" id="map">{@render map!()}</div>
    {#if under}<div class="under">{@render under()}</div>{/if}
    {#if isOver}<ChosenRow row={chosen} />{/if}
  </aside>
{/snippet}
{#snippet text()}{#if children}<div class="text">{@render children()}</div>{/if}{/snippet}

<div class="page" class:split={map || side} class:rested={rest} bind:this={root}>
  <!-- Without anything in it, it takes no room. -->
  <div class="whole top">{@render above?.()}<Jumps {parts} /></div>
  {#if map && isMapMain}
    <div class="main">{@render mapped()}</div>
    <div class="side">{@render text()}</div>
  {:else if map && isMapFirst}
    <div class="side">{@render mapped()}</div>
    <div class="main">{@render text()}</div>
  {:else}
    <div class="main">{@render text()}</div>
    {#if map || side}
      <div class="side" class:long={(side || under) && !isMapKept} class:kept={isMapKept}>
        {#if map}{@render mapped()}{/if}
        {#if side}<div class="text">{@render side()}</div>{/if}
      </div>
    {/if}
  {/if}
  {#if rest}<div class="main"><div class="text">{@render rest()}</div></div>{/if}
  {#if below}<div class="whole">{@render below()}</div>{/if}
</div>
{#if isAway && !isOver}
  <button type="button" class="to-map" onclick={() => void toMap()}>
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M2 5 7 3l6 2 5-2v12l-5 2-6-2-5 2zM7 3v12M13 5v12" />
    </svg>
    Map
  </button>
{/if}

<style>
  .page {
    /* Rows of a list stand below each other in a column, and side by side across the page. */
    --columns: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-part) var(--space-5);
    padding: var(--space-5) var(--sides) var(--space-6);
  }
  .page > div:empty {
    display: none;
  }
  .text {
    container-type: inline-size;
  }
  .map {
    height: min(85vw, 26rem);
    /* A mark near the edge must not widen the page while the map settles. */
    overflow-x: clip;
  }
  /* What follows across the page keeps the same distance as the parts in a column. */
  .whole > :global(* + *) {
    margin-top: var(--space-part);
  }
  .whole > :global(.opening:first-child) {
    margin-top: 0;
  }
  /* The links to the parts belong to the opening and not to a part of their own. */
  .top > :global(nav:last-child) {
    margin-top: var(--space-3);
  }
  .top > :global(nav:first-child) {
    margin-top: 0;
  }
  aside + .text {
    margin-top: var(--space-part);
  }
  /* The parts of the narrow column stand on both sides of the text. */
  @media (max-width: 62rem) {
    .kept {
      display: contents;
    }
    .kept > aside:not(.over) {
      order: 1;
    }
    .main:has(+ .kept) {
      order: 2;
    }
    .kept > .text {
      order: 3;
      margin-top: 0;
    }
    .kept ~ .whole {
      order: 4;
    }
  }
  @media (min-width: 40.01rem) {
    .whole,
    :not(.split) > .main {
      --columns: 2;
    }
  }
  @media (min-width: 62.01rem) {
    .page {
      grid-template-columns: repeat(12, minmax(0, 1fr));
    }
    .page > div {
      grid-column: 1 / -1;
    }
    /* The two columns share a row, whichever comes first for a phone. */
    .page {
      grid-auto-flow: dense;
    }
    .split > .main {
      grid-column: 1 / span 7;
    }
    .split > .side {
      grid-column: 8 / span 5;
    }
    /* The other column goes on beside both parts of the wide one. */
    .rested {
      grid-template-rows: auto 1fr;
    }
    .rested > .side {
      grid-row: span 2;
    }
    .whole,
    :not(.split) > .main {
      --columns: 3;
    }
    /* The map is as high as the text beside it, so that both end together. It is never
       lower than its marks need to stand apart, and beside much text it stays in view. */
    aside {
      min-height: 30rem;
    }
    :is(.main, .side:not(.long, .kept)) > aside {
      height: 100%;
    }
    .main > aside {
      min-height: 32rem;
    }
    .map {
      position: sticky;
      top: calc(var(--header) + 1rem);
      height: min(100%, 44rem, calc(100svh - var(--header) - 2rem));
    }
    .kept {
      display: flex;
      flex-direction: column;
    }
    .kept > aside {
      flex: 1;
      height: auto;
    }
    /* A list of the parts stays in view as well. */
    .long > .text:only-child {
      position: sticky;
      top: calc(var(--header) + 1rem);
    }
    /* Beside a long list the ground itself says how high it is, whatever stands above and below it. */
    .long .map {
      position: static;
      height: auto;
    }
  }
  /* A line of its own along the edge of the window, so that it cuts off no part of a row. */
  .to-map {
    position: fixed;
    inset: auto 0 0;
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 2.75rem;
    padding: 0 0 env(safe-area-inset-bottom);
    border: 0;
    border-top: 1px solid var(--line-control);
    background: var(--ground-deep);
    color: var(--ink);
    font: inherit;
    cursor: pointer;
  }
  .to-map:hover {
    color: var(--beam);
  }
  .to-map svg {
    width: 1.5rem;
    height: 1.5rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linejoin: round;
  }
  /* Beside the text the map stays in view anyway. */
  @media (min-width: 62.01rem) {
    .to-map {
      display: none;
    }
  }
  /* On a phone, over the whole page. */
  aside.over {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    min-height: 0;
    margin: 0;
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--ground);
  }
  .over .map {
    position: static;
    flex: 1;
    height: auto;
    min-height: 0;
  }
  .over .under {
    flex: none;
    padding: 0 var(--gutter) var(--space-2);
  }
  .under {
    margin-top: var(--space-3);
  }
  /* Nothing around the map touches the edge of the screen but the map and its tabs. */
  .over :global(label.menu) {
    padding-inline: var(--gutter);
  }
  .over :global(figcaption) {
    padding: var(--space-2) var(--gutter) var(--space-2);
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: var(--header);
    padding: 0 calc(var(--gutter) - var(--space-2)) 0 var(--gutter);
    background: var(--ground-deep);
  }
  strong {
    overflow: hidden;
    font: 700 var(--title-4) / 1.2 var(--display);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .bar button {
    flex: none;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    cursor: pointer;
  }
  .bar button:hover {
    color: var(--beam);
  }
  .bar svg {
    width: 1.375rem;
    height: 1.375rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
  }
  /* Without a map there is only a sentence. */
  .map:has(:global(.no-map)) {
    height: auto;
  }
</style>
