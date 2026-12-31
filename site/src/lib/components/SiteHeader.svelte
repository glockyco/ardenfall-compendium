<script lang="ts">
  import { page } from "$app/state";
  import { isDemo } from "#lib/build.ts";
  import { aboutPath, discordUrl, demoUrl, gameUrl, siteName, supportUrl } from "#lib/site.ts";
  import Search from "#lib/full/Search.svelte";
  import type { MenuEntry } from "../menu.ts";
  import Mark from "./Mark.svelte";
  import MenuRound from "./MenuRound.svelte";
  import MenuSuns from "./MenuSuns.svelte";
  import MenuTiles from "./MenuTiles.svelte";

  /** The path of the page that shows the header. */
  const { current }: { current: string } = $props();

  const outside = [
    { name: "Steam", href: isDemo ? demoUrl : gameUrl },
    { name: "Discord", href: discordUrl },
    { name: "Ko-fi", href: supportUrl },
  ];

  const { first, groups } = $derived(page.data.menu!);
  /** The list of a kind is more exact than all items, which its address starts with too. */
  const here = $derived(
    [...groups.flatMap(({ entries }) => entries), ...first]
      .filter(({ href }) => current === href || current.startsWith(`${href}/`))
      .toSorted((a, b) => b.href.length - a.href.length)[0]?.href,
  );
  const holds = (entries: readonly MenuEntry[]) => entries.some(({ href }) => href === here);
  /** On a phone and in the search, one round stands for all items. The kinds have a page of their own. */
  const rounds = $derived([
    ...first,
    ...groups.flatMap(({ entries }) => entries.filter(({ href }) => href === "/items").map((entry) => ({ ...entry, name: "Items" }))), // prettier-ignore
  ]);
  const tiled = $derived(groups.filter(({ id }) => id !== "items"));

  let nav: HTMLElement;
  const open = () => nav.querySelectorAll<HTMLDetailsElement>("details[open]");
  function onkeydown(event: KeyboardEvent) {
    const [own] = open();
    if (event.key !== "Escape" || !own) return;
    own.open = false;
    own.querySelector("summary")!.focus();
  }
  /** A press or the focus goes elsewhere. */
  function left(target: EventTarget | null) {
    for (const own of open()) if (target instanceof Node && !own.contains(target)) own.open = false;
  }
  /** The browser keeps a page as it was left, so the button "Back" would show its menu still open. */
  function onpageshow() {
    for (const own of open()) own.open = false;
  }
</script>

<svelte:window onpointerdown={(event) => left(event.target)} {onpageshow} />

{#snippet link({ name, href }: MenuEntry)}
  <a class="page" {href} aria-current={href === here ? "page" : undefined}>{name}</a>
{/snippet}

<header>
  <a class="brand" href="/" aria-label="{siteName}, home">
    <Mark />
    <span class="name"><b>Ardenfall</b> <i>Compendium</i></span>
  </a>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <nav
    aria-label="Site"
    bind:this={nav}
    {onkeydown}
    onfocusout={(event) => left(event.relatedTarget)}
  >
    <div class="bar">
      {#each first as entry (entry.href)}{@render link(entry)}{/each}
      {#each groups as { id, name, entries } (id)}
        <!-- A panel with a single page would only be a detour to it. -->
        {#if entries.length === 1}{@render link(entries[0]!)}{:else}
          {@const half = Math.ceil(entries.length / 2)}
          <details name="site">
            <summary class="page" class:here={holds(entries)}>{name}</summary>
            <div class="drawer" class:items={id === "items"}>
              {#if id === "items"}
                <MenuSuns {entries} at={here} most={[half, half, half, half]} />
              {:else}<MenuTiles {entries} {here} isLarge sizes="30rem" />{/if}
            </div>
          </details>
        {/if}
      {/each}
    </div>
    <!-- A narrow screen shows everything at once. -->
    <details class="narrow" name="site">
      <summary class="page">Menu</summary>
      <div class="drawer">
        <ul class="rounds">
          {#each rounds as entry (entry.href)}
            <li>
              <MenuRound
                {entry}
                sizes="8rem"
                isHere={here !== undefined &&
                  (here === entry.href || (entry.href === "/items" && here.startsWith("/items/")))}
              />
            </li>
          {/each}
        </ul>
        {#each tiled as { id, name, entries } (id)}
          <h2>{name}</h2>
          <MenuTiles {entries} {here} sizes="(max-width: 48rem) 50vw, 20rem" />
        {/each}
        <ul class="rest">
          <li><a href={aboutPath}>About</a></li>
          {#each outside as { name, href } (href)}<li><a {href}>{name}</a></li>{/each}
        </ul>
      </div>
    </details>
    <Search {rounds} groups={tiled} />
  </nav>
</header>

<style>
  header {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    height: var(--header);
    padding: 0 var(--sides);
    background: var(--ground-deep);
    /* Bright parts of the page would show as a line between the first strokes of the edge below. */
    box-shadow: 0 0.4rem var(--ground-deep);
    view-transition-name: header;
  }
  /* The bar is painted over the page, like every other edge of the site. */
  header::after {
    content: "";
    position: absolute;
    inset: calc(100% - 1px) 0 auto;
    height: 1.1rem;
    background: var(--ground-deep);
    mask: url("../assets/brush-edge.svg") 0 100% / auto 100% repeat-x;
    scale: 1 -1;
    pointer-events: none;
  }
  a {
    color: var(--ink);
    text-decoration: none;
    white-space: nowrap;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .name {
    display: grid;
  }
  .brand b {
    font: var(--font-brand);
  }
  i {
    color: var(--accent);
    font: var(--font-brand-second);
  }
  .brand:hover :is(b, i) {
    color: var(--beam);
  }
  nav,
  .bar {
    display: flex;
    align-items: center;
    height: 100%;
  }
  .bar {
    gap: clamp(0rem, 1.4vw - 0.7rem, 0.9rem);
    margin-right: var(--space-2);
  }
  .page {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: 100%;
    padding-inline: var(--space-1);
    font: var(--font-tile);
    cursor: pointer;
    list-style: none;
  }
  .page::after {
    content: "";
    position: absolute;
    inset: auto 0 0.75rem;
    height: 0.375rem;
    background: var(--beam);
    clip-path: polygon(0 60%, 30% 25%, 72% 10%, 100% 35%, 66% 62%, 25% 100%);
    opacity: 0;
    transform-origin: 0 50%;
    transition: opacity var(--quick);
  }
  .page:is(:hover, [aria-current], .here)::after,
  [open] > .page::after {
    opacity: 1;
  }
  @media (prefers-reduced-motion: no-preference) {
    .page::after {
      scale: 0 1;
      transition:
        opacity var(--quick),
        scale var(--calm) var(--ease);
    }
    .page:is(:hover, [aria-current], .here)::after,
    [open] > .page::after {
      scale: 1;
    }
  }
  /* While a panel is open, only its own word is marked. */
  nav:has([open]) .page:is(.here, [aria-current]):not(:hover, [open] > *)::after {
    opacity: 0;
  }
  /* The word is as high as the header, so a ring around it would be cut off. */
  .page:focus-visible {
    outline-offset: -3px;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary::before {
    content: "";
    order: 1;
    width: 0.5rem;
    height: 0.5rem;
    border: solid currentColor;
    border-width: 0 2.5px 2.5px 0;
    rotate: 45deg;
    translate: 0 -0.15rem;
  }
  [open] > summary::before {
    rotate: 225deg;
    translate: 0 0.1rem;
  }
  details {
    height: 100%;
  }
  details::details-content {
    transition: none;
  }
  .drawer {
    --tile: clamp(8rem, 14vw, 12.5rem);
    position: absolute;
    top: 100%;
    left: 0;
    width: 100%;
    max-height: calc(100dvh - var(--header));
    padding: var(--space-4) var(--sides) var(--space-5);
    overflow: hidden auto;
    overscroll-behavior: contain;
    background: var(--ground-deep);
    box-shadow: 0 2rem 3rem color-mix(in srgb, var(--ground-deep) 73%, transparent);
  }
  .items {
    --sun-size: 6.75rem;
    background: linear-gradient(var(--paint-violet-shade), var(--ground-deep));
  }
  .rounds {
    display: grid;
    grid-auto-columns: 1fr;
    grid-auto-flow: column;
    --round: 6rem;
  }
  .rest {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0 var(--space-4);
    margin-top: var(--space-2);
  }
  .rest a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .rest a:hover {
    color: var(--beam);
  }
  h2 {
    margin: var(--space-3) 0 var(--space-2);
    font: var(--font-group);
  }
  .narrow {
    display: none;
  }
  @media (max-width: 62rem) {
    .bar {
      display: none;
    }
    .narrow {
      display: block;
    }
    .drawer {
      --tile: 7.5rem;
      padding: var(--space-3) var(--gutter) var(--space-4);
    }
  }
  /* All of it fits into the window of a phone. */
  @media (max-width: 47.99rem) {
    .drawer {
      --tile: 5.25rem;
    }
    .rounds {
      --round: 5.5rem;
    }
  }
  /* The rounds of four entries still leave space between them. */
  @media (max-width: 22.5rem) {
    .rounds {
      --round: 4.25rem;
    }
  }
</style>
