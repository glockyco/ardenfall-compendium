<script lang="ts">
  import type { Snippet } from "svelte";
  import MenuArt from "../components/MenuArt.svelte";
  import { heldHeadings, OVERVIEW } from "./held.svelte.ts";
  import type { Photo } from "./photos.ts";
  import { linkOnce } from "./statlinks.ts";

  interface Props {
    /** The address of the part on its page. */
    id?: string | undefined;
    title: string;
    /** The page of what the heading names. */
    href?: string | undefined;
    /** A part inside another one has a smaller heading. */
    level?: "h2" | "h3";
    /** The number of the part, as it stands on the map. */
    mark?: Snippet | undefined;
    /** The place that the part is about. Its heading then stands before this picture. */
    picture?: Photo | undefined;
    /** What stands across from the heading, such as `12 quests`. */
    note?: string | undefined;
    children: Snippet;
  }
  const { id, title, href, level = "h2", mark, picture, note, children }: Props = $props();
  const uid = $props.id();
  linkOnce();
  const name = $derived(id ?? uid);
  const held = heldHeadings();
  /** What the overview of the page says about this part, when its heading stays in view. */
  const own = $derived(level === "h2" ? held?.parts().find((part) => part.id === id) : undefined);
</script>

{#snippet heading(at: string)}
  <svelte:element this={level} id={at}>
    {#if href}<a {href}>{title}</a>{:else}{title}{/if}
  </svelte:element>
{/snippet}

{#snippet line(at: string)}
  {#if picture}
    <div class="view">
      <img
        src={picture.src}
        srcset={picture.srcset}
        sizes="(max-width: 62rem) 100vw, 75rem"
        alt=""
        loading="lazy"
        decoding="async"
        style:object-position="50% {50 + 60 * (picture.sky ?? 0)}%"
      />
    </div>
  {/if}
  {#if own?.art}<span class="art"><MenuArt art={own.art} sizes="2.5rem" /></span>{/if}
  <!-- The number follows the last word, also in the second line of a long name. -->
  <div class="named">{@render heading(at)}{@render mark?.()}</div>
  {#if note}<p>{note}</p>{/if}
{/snippet}

<!-- A part inside another one is no landmark. Several on a page can have the same heading. -->
{#if held && own}
  <!-- The address leads to the part. A browser would look for a held heading where it is held. -->
  <section
    class="h2 held flow"
    class:long={title.length > (own.art ? 18 : 24)}
    class:medium={own.art && title.length > 13}
    class:pictured={picture}
    id={name}
    aria-labelledby="{name}-heading"
  >
    <div class="heading" class:now={held.current === id} class:past={held.past === id}>
      {@render line(`${name}-heading`)}
      <button type="button" popovertarget={OVERVIEW} aria-label="On this page">
        <span></span>
      </button>
    </div>
    {@render children()}
  </section>
{:else}
  <section
    class="{level} flow"
    class:pictured={picture}
    aria-labelledby={level === "h3" ? undefined : name}
  >
    {#if picture}<div class="heading">{@render line(name)}</div>
    {:else if mark}<div class="marked">{@render heading(name)}{@render mark()}</div>
    {:else}{@render heading(name)}{/if}
    {@render children()}
  </section>
{/if}

<style>
  /* A heading stands closer to what it names than to what comes before it. */
  .h2:not(:first-child) {
    margin-top: var(--space-part);
  }
  /* A held heading has room above it. */
  .held:not(:first-child) {
    margin-top: calc(var(--space-part) - var(--space-3));
  }
  .marked {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }
  .marked > :global(:is(h2, h3)) {
    margin: 0;
  }
  .h2 > :global(h2) {
    margin-bottom: var(--space-3);
  }
  .h3:not(:first-child) {
    margin-top: var(--space-5);
  }
  :global(h2) + .h3:not(:first-child) {
    margin-top: 0;
  }
  .h3 > :global(h3) {
    margin-bottom: var(--space-3);
  }

  /* The line of a heading that is held or stands before a picture. */
  .heading {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    /* It reaches a little beyond the text, so that nothing looks out beside it. */
    margin: 0 calc(-1 * var(--space-3)) var(--space-0);
    padding: 0 var(--space-3);
  }
  /* The number stands in the middle of these letters, not in that of the smaller ones of a text. */
  .named {
    font: var(--font-part);
    text-wrap: balance;
  }
  .named > :global(h2) {
    display: inline;
    margin-right: var(--space-2);
  }
  .heading > p {
    flex: none;
    margin-left: auto;
    font: var(--font-small);
  }

  /* The held heading. Its size never changes, so nothing moves when it stops below the header. */
  :global(html:has(.held)) {
    --held: calc(var(--size-part) + 1.875rem);
    scroll-padding-top: var(--header);
  }
  /* What a link or the keyboard brings into view stands below the held line. The line itself is always in view. */
  .held > :global(:not(.heading)),
  .held > :global(:not(.heading) :is(a, button, input, select, summary, [id])) {
    scroll-margin-top: calc(var(--held) + 0.5rem);
  }
  .held > .heading {
    position: sticky;
    top: var(--header);
    z-index: 3;
    height: var(--held);
    /* The rough edge of the header hangs over it. */
    padding: var(--space-3) var(--space-3) var(--space-1);
    background: var(--ground);
  }
  .held > .past {
    position: static;
  }
  /* On a phone a long name takes two lines. */
  @media (max-width: 40rem) {
    .held.long {
      --held: calc(2 * var(--size-part) + 1.875rem);
    }
  }
  @media (max-width: 23rem) {
    .held.medium {
      --held: calc(2 * var(--size-part) + 1.875rem);
    }
  }

  /* The name of a place stands before a picture of it. While it is held, the lower part of the picture stays. */
  .pictured {
    --band: 9rem;
  }
  .pictured.held {
    --held: 4rem;
  }
  .pictured > .heading {
    isolation: isolate;
    align-items: end;
    height: var(--band);
    padding: 0 calc(2 * var(--space-3)) var(--space-3);
  }
  .pictured.held > .heading {
    top: calc(var(--header) + var(--held) - var(--band));
  }
  .pictured :global(h2 a) {
    color: var(--ink);
    text-decoration: none;
  }
  /* All of the picture leads there. */
  .pictured :global(h2 a::after) {
    content: "";
    position: absolute;
    inset: 0 var(--space-3);
  }
  .held :global(.now h2 a) {
    position: relative;
    z-index: 1;
  }
  .pictured > .heading:hover :global(h2 a) {
    color: var(--beam);
  }
  .view {
    position: absolute;
    inset: 0 var(--space-3);
    z-index: -1;
    overflow: hidden;
    clip-path: var(--chipped);
    background: var(--panel);
  }
  .view img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .view::after {
    content: "";
    position: absolute;
    inset: 25% 0 0;
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--ground-deep) 90%, transparent) 15%,
      transparent
    );
  }
  /* The number of things ends at the edge until the button needs that room. */
  .pictured.held > .heading:not(.now) > p {
    translate: 2.375rem;
  }
  /* All headings of a page have one size, also those without a picture. */
  @media (max-width: 40rem) {
    /* The held line has room for a single one. */
    .pictured > .now :global(h2) {
      margin-right: 0;
      text-wrap: nowrap;
    }
    .pictured > .now > p {
      display: none;
    }
    .pictured > .now > button {
      margin-left: auto;
    }
  }
  /* "Suromi Southern Coast" and the button need more than the smallest phone has. */
  @media (max-width: 23rem) {
    .pictured > .now :global(h2) {
      font: var(--font-group);
    }
  }

  /* The text goes below a painted edge, as it does below the header. */
  .held > .heading::after {
    content: "";
    position: absolute;
    inset: calc(100% - 1px) 0 auto;
    height: 0.75rem;
    background: var(--ground);
    mask: url("../assets/brush-edge.svg") 0 100% / auto 100% repeat-x;
    scale: 1 -1;
    opacity: 0;
    pointer-events: none;
  }
  .held > .now::after {
    opacity: 1;
  }
  .art {
    position: relative;
    flex: none;
    width: 2.25rem;
    height: 2.25rem;
    --sun-foot: 0cqh;
    --sun-width: 95;
    --foot: 0cqh;
    --broad: 95;
    --high: 95;
  }
  .art > :global(.art) {
    overflow: visible;
    background: none;
  }
  button {
    flex: none;
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    margin-left: -0.25rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    cursor: pointer;
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--quick);
  }
  .now button,
  button:focus-visible {
    opacity: 1;
    pointer-events: auto;
  }
  /* The whole line answers, because a finger goes for the name. A name that leads to a page keeps doing that. */
  .now button::after {
    content: "";
    position: absolute;
    inset: 0;
  }
  button:focus-visible {
    outline: none;
  }
  .heading:has(button:focus-visible)::before {
    content: "";
    position: absolute;
    inset: 0.875rem 0.5rem 0;
    border: 3px solid var(--beam);
    border-radius: 2px;
  }
  /* The arrow of the menus in the header. */
  button span {
    width: 0.6rem;
    height: 0.6rem;
    border: solid currentColor;
    border-width: 0 2.5px 2.5px 0;
    rotate: 45deg;
    translate: 0 -0.15rem;
  }
  .now:has(button:hover) {
    color: var(--beam);
  }
  .now button:hover {
    color: var(--beam);
  }
  /* The number leads to the map, also while the line opens the overview. */
  .named > :global(button) {
    position: relative;
    z-index: 1;
  }
  :global(body:has(#overview:popover-open)) .now button span {
    rotate: 225deg;
    translate: 0 0.15rem;
  }
  /* It becomes one area with the drawer, which reaches from edge to edge. */
  :global(body:has(#overview:popover-open)) .now {
    background: var(--ground-deep);
    box-shadow: 0 0 0 100vmax var(--ground-deep);
    clip-path: inset(0 -100vmax -1px);
  }
  :global(body:has(#overview:popover-open)) .held > .now::after {
    opacity: 0;
  }
  /* Without scripts nothing says which heading is held. The browser opens the overview by itself. */
  @media (scripting: none) {
    .heading button {
      opacity: 1;
      pointer-events: auto;
    }
  }
  /* A low window, such as one at 400% zoom, needs its room for the text. */
  @media (max-height: 30rem) {
    .held > .heading {
      position: relative;
      top: 0;
    }
    .held > .heading::after,
    .heading button {
      display: none;
    }
    :global(html:has(.held)) {
      --held: 0rem;
      scroll-padding-top: calc(var(--header) + 1rem);
    }
    .held:not(.pictured) > .heading {
      height: auto;
    }
  }
  /* Short parts beside a map or a long list stay in view with it, and a second held line would say something else. */
  @media (min-width: 62.01rem) {
    :global(.split > .side) .held:not(:first-child) {
      margin-top: var(--space-part);
    }
    :global(.split > .side) .held > .heading {
      position: relative;
      top: 0;
      height: auto;
      margin-block: 0 var(--space-3);
      padding-block: 0;
    }
    :global(.split > .side) .held > .heading::after,
    :global(.split > .side) .heading button {
      display: none;
    }
    :global(.split > .side) .held,
    :global(.split > .side) .held :global(*) {
      scroll-margin-top: 1rem;
    }
  }
</style>
