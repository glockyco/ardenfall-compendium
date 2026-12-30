<script lang="ts">
  import { page } from "$app/state";
  import { isDemo } from "#lib/build.ts";
  import {
    aboutPath,
    discordUrl,
    demoUrl,
    gameUrl,
    rulesRoute,
    siteName,
    supportUrl,
  } from "#lib/site.ts";
  import Search from "#lib/full/Search.svelte";
  import type { MenuEntry } from "../menu.ts";
  import Mark from "./Mark.svelte";
  import MenuSuns from "./MenuSuns.svelte";
  import MenuTile from "./MenuTile.svelte";

  /** The path of the page that shows the header. */
  const { current }: { current: string } = $props();

  // The icons of Steam and Discord are from Simple Icons, which are in the public domain. The cup has the
  // shapes of Ko-fi's own logo from https://more.ko-fi.com/brand-assets, filled in one colour like the others.
  const links = [
    {
      ...(isDemo
        ? { name: "Ardenfall Demo on Steam", short: "Demo on Steam", href: demoUrl }
        : { name: "Ardenfall on Steam", short: "Steam", href: gameUrl }),
      icon: "M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z",
    },
    {
      name: "Ardenfall Discord",
      short: "Discord",
      href: discordUrl,
      icon: "M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z",
    },
    {
      name: "Support this site on Ko-fi",
      short: "Ko-fi",
      href: supportUrl,
      icon: "M18.05 3.15C16.53 3 15.47 2.95 11.37 2.95C8.73 2.95 6.51 2.97 4.71 3.2C2.33 3.5 0.3 5.33 0.3 8.69C0.3 12.06 0.48 14.67 1.85 16.98C3.39 19.61 5.97 21.05 9.32 21.05H10.13C14.23 21.05 16.46 18.88 17.57 17.15C18.05 16.39 18.41 15.63 18.64 14.87C21.55 14.62 23.7 12.21 23.7 9.28V8.87C23.7 5.71 21.63 3.5 18.05 3.15H18.05ZM16.85 10.75C16.85 11.12 17.13 11.39 17.61 11.39C19.16 11.39 20.01 10.51 20.01 9.05C20.01 7.59 19.16 6.68 17.61 6.68C17.13 6.68 16.85 6.96 16.85 7.32V10.76V10.75ZM4.68 10.32C4.68 11.81 5.52 13.1 6.58 14.12C7.29 14.8 8.4 15.51 9.16 15.96C9.39 16.09 9.62 16.17 9.87 16.17C10.18 16.17 10.43 16.09 10.63 15.96C11.39 15.51 12.51 14.8 13.19 14.12C14.28 13.1 15.12 11.81 15.12 10.32C15.12 8.69 13.9 7.25 12.15 7.25C11.11 7.25 10.41 7.78 9.87 8.52C9.39 7.78 8.66 7.25 7.62 7.25C5.85 7.25 4.68 8.69 4.68 10.32",
    },
  ];

  const { first, groups, regions } = $derived(page.data.menu!);
  const isAt = ({ href }: { href: string }) => current === href || current.startsWith(`${href}/`);
  /** The list of a kind is more exact than all items, which its address starts with too. */
  const here = $derived(
    [...groups.flatMap(({ entries }) => entries), ...first, ...regions]
      .filter(isAt)
      .toSorted((a, b) => b.href.length - a.href.length)[0]?.href,
  );
  const holds = (entries: readonly { href: string }[]) => entries.some(({ href }) => href === here);

  /** What the search offers before a reader types, the parts that most of them look for. */
  const WAYS = ["/places", "/people", "/creatures", "/items", "/spells", rulesRoute];
  const ways = $derived([
    ...first,
    ...WAYS.flatMap((href) => groups.flatMap(({ entries }) => entries.filter((entry) => entry.href === href))), // prettier-ignore
  ].slice(0, 8).map((entry) => (entry.href === "/items" ? { ...entry, name: "Items" } : entry))); // prettier-ignore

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
</script>

<svelte:window onpointerdown={(event) => left(event.target)} />

{#snippet tiles(entries: MenuEntry[], sizes: string, isBand = false)}
  {#each entries as entry (entry.href)}
    <li><MenuTile {entry} isHere={entry.href === here} {sizes} {isBand} /></li>
  {/each}
{/snippet}

{#snippet link({ name, href }: MenuEntry)}
  <a class="page" {href} aria-current={href === here ? "page" : undefined}>{name}</a>
{/snippet}

{#snippet places(sizes: string)}
  <ul class="regions">
    {#each regions as { name, href, scene } (href)}
      <li>
        <a {href} aria-current={href === here ? "page" : undefined}>
          {#if scene}
            <img
              src={scene.src}
              srcset={scene.srcset}
              {sizes}
              alt=""
              loading="lazy"
              decoding="async"
              style:object-position="50% {50 + 50 * (scene.sky ?? 0)}%"
            />
          {/if}
          <b>{name}</b>
        </a>
      </li>
    {/each}
  </ul>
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
    {#each first as entry (entry.href)}{@render link(entry)}{/each}
    {#each groups as { id, name, entries } (id)}
      <!-- A panel with a single page would only be a detour to it. -->
      {#if entries.length === 1}
        {@render link(entries[0]!)}
      {:else}
        <details class="group" name="site">
          <summary
            class="page"
            class:here={holds(id === "world" ? [...entries, ...regions] : entries)}
          >
            {name}
          </summary>
          {#if id === "items"}
            {@const half = Math.ceil(entries.length / 2)}
            <div class="drawer items">
              <MenuSuns {entries} at={here} most={[half, half, half, half]} />
            </div>
          {:else if id === "world"}
            <div class="drawer world">
              <ul class="slats">
                {@render tiles(entries, "25rem")}
              </ul>
              {@render places("20rem")}
            </div>
          {:else}
            <ul class="drawer slats {id}">
              {@render tiles(entries, "30rem")}
            </ul>
          {/if}
        </details>
      {/if}
    {/each}
    <!-- A narrow screen shows everything at once. -->
    <details class="narrow" name="site">
      <summary class="page">Menu</summary>
      <div class="drawer">
        <ul class="first">
          {@render tiles(first, "45vw")}
        </ul>
        {#each groups as { id, name, entries } (id)}
          {#if id === "items"}
            <h2>{name} <a href="/items">All items</a></h2>
            <MenuSuns
              entries={entries.filter(({ href }) => href !== "/items")}
              at={here}
              most={[4, 4, 4, 4]}
            />
          {:else}
            {#if id !== "world"}<h2>{name}</h2>{/if}
            <ul class="bands" class:pairs={id === "world"}>
              {@render tiles(entries, "60vw", true)}
            </ul>
            {#if id === "world"}{@render places("45vw")}{/if}
          {/if}
        {/each}
        <ul class="rest">
          <li><a href={aboutPath}>About</a></li>
          {#each links as { short, href } (href)}
            <li><a {href}>{short}</a></li>
          {/each}
        </ul>
      </div>
    </details>
    <Search {ways} />
    {#each links as link (link.href)}
      <a class="icon" href={link.href} aria-label={link.name} title={link.name}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={link.icon} /></svg>
      </a>
    {/each}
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
    font-family: var(--display);
    line-height: 1;
  }
  b {
    font-size: 1.375rem;
  }
  i {
    color: var(--accent);
    font-size: 1.06rem;
    font-style: normal;
  }
  .brand:hover :is(b, i) {
    color: var(--beam);
  }
  nav {
    display: flex;
    align-items: center;
    height: 100%;
    margin-right: -0.625rem;
  }
  .page {
    position: relative;
    display: flex;
    align-items: center;
    height: 100%;
    margin-right: var(--space-2);
    font: 700 1.3125rem/1 var(--display);
  }
  .page:not(summary) + .page,
  details + .page,
  details {
    margin-left: var(--space-3);
  }
  .page::after {
    content: "";
    position: absolute;
    inset: auto -0.375rem 0.75rem;
    height: 0.375rem;
    background: var(--beam);
    clip-path: polygon(0 60%, 30% 25%, 72% 10%, 100% 35%, 66% 62%, 25% 100%);
    opacity: 0;
    transform-origin: 0 50%;
    transition: opacity var(--quick);
  }
  .page:hover {
    color: var(--ink);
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
  nav:has([open]) details:not([open]) > .here:not(:hover)::after {
    opacity: 0;
  }
  .icon {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    color: var(--ink-soft);
  }
  .icon:hover {
    color: var(--beam);
  }
  svg {
    width: 1.375rem;
    height: 1.375rem;
    fill: currentColor;
    fill-rule: evenodd;
  }
  details {
    height: 100%;
  }
  details::details-content {
    transition: none;
  }
  summary {
    gap: var(--space-1);
    list-style: none;
    cursor: pointer;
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
  .drawer {
    position: absolute;
    top: 100%;
    left: 0;
    width: 100%;
    max-height: calc(100dvh - var(--header));
    padding: var(--space-3) var(--sides) var(--space-4);
    overflow: hidden auto;
    overscroll-behavior: contain;
    background: var(--ground-deep);
    box-shadow: 0 2rem 3rem #000b;
  }
  .slats {
    display: flex;
    gap: var(--space-1);
    --tile-name: 2.25rem;
  }
  .slats li {
    flex: 1;
    min-width: 0;
    height: clamp(18rem, 34vw, 27rem);
  }
  .world {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(14rem, 22vw, 19rem);
    gap: var(--space-3);
  }
  /* The longest name fits into the width of its picture. */
  .world .slats {
    --tile-name: clamp(1.25rem, 1.8vw, 2.25rem);
  }
  /* A strip of its landscape for each region, with the name before the darker side. */
  .regions {
    display: grid;
    grid-auto-rows: minmax(2.75rem, 1fr);
    gap: var(--space-0);
  }
  .regions a {
    position: relative;
    display: flex;
    align-items: center;
    height: 100%;
    padding: 0 var(--space-3);
    overflow: hidden;
    clip-path: var(--chipped);
    background: var(--panel);
  }
  .regions img {
    position: absolute;
    inset: 0 0 0 auto;
    width: 75%;
    height: 100%;
    object-fit: cover;
    transition: filter var(--quick);
  }
  .regions a::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    background: linear-gradient(90deg, var(--panel) 26%, rgb(51 21 26 / 62%) 62%, transparent);
  }
  .regions b {
    position: relative;
    z-index: 2;
    font: 700 1.1875rem / 1.05 var(--display);
    text-shadow: 0 0 0.4rem var(--ground-deep);
  }
  .regions a:is(:hover, [aria-current]) b {
    color: var(--beam);
  }
  .regions a:hover img {
    filter: brightness(1.15);
  }
  .regions a:focus-visible {
    outline-offset: -4px;
  }
  .character {
    --tile-name: 1.75rem;
  }
  .character li {
    height: clamp(16rem, 27vw, 22rem);
  }
  .items {
    background: linear-gradient(#2c1733, var(--ground-deep));
    --sun-size: 8.75rem;
    --sun-name: 700 1.25rem / 1.1 var(--display);
  }
  .narrow {
    display: none;
  }
  /* All pages and the search have to fit beside the name. The footer has the other sites too. */
  @media (max-width: 84rem) {
    .page {
      font-size: 1.1875rem;
    }
    .page:not(summary) + .page,
    details + .page,
    details {
      margin-left: var(--space-2);
    }
  }
  @media (max-width: 77rem) {
    .icon {
      display: none;
    }
  }
  @media (max-width: 70rem) {
    .page {
      font-size: 1.3125rem;
    }
    nav > a.page,
    .group {
      display: none;
    }
    .narrow {
      display: block;
    }
    .narrow .drawer {
      padding: var(--space-0) var(--space-2) var(--space-2);
      --sun-size: 4.5rem;
      --sun-name: 800 1rem / 1.15 "Alegreya Sans", sans-serif;
      --tile-name: 1.5rem;
    }
  }
  h2 {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: var(--space-3) var(--space-2) var(--space-1);
    font-size: 1.75rem;
  }
  h2 a {
    padding-block: var(--space-2);
    font:
      700 1.1875rem/1.2 "Alegreya Sans",
      sans-serif;
    color: var(--accent);
    text-decoration-line: underline;
  }
  h2 a:hover {
    color: var(--beam);
  }
  .first {
    display: grid;
    grid-auto-columns: 1fr;
    grid-auto-flow: column;
    grid-auto-rows: 7rem;
    gap: var(--space-0);
    margin-bottom: var(--space-0);
    --tile-name: 1.25rem;
  }
  @media (max-width: 40rem) {
    /* Four names don't fit into one line. */
    .first:has(> :nth-child(4)) {
      grid-template-columns: 1fr 1fr;
      grid-auto-flow: row;
      grid-auto-rows: 6rem;
    }
  }
  /* The name stands on the left, and the picture fades in beside it. */
  .bands {
    display: grid;
    grid-auto-rows: 5.5rem;
    gap: var(--space-0);
    --symbols-at: 50cqh;
  }
  /* With the regions below them, the pages of the world take no more room than one below the other. */
  .pairs {
    grid-template-columns: 1fr 1fr;
    --tile-name: 1.3125rem;
  }
  /* Without a neighbour, a page takes the whole line. */
  .pairs > :global(:last-child:nth-child(odd)) {
    grid-column: 1 / -1;
  }
  .narrow .regions {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin-top: var(--space-0);
  }
  @media (max-width: 40rem) {
    .narrow .regions {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .narrow .regions a {
      padding: 0 var(--space-2);
    }
    .narrow .regions b {
      font:
        800 1rem / 1.05 "Alegreya Sans",
        sans-serif;
    }
  }
  .rest {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-4);
    padding: var(--space-1) var(--space-2) 0;
  }
  .rest a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    color: var(--ink-soft);
  }
  .rest a:hover {
    color: var(--beam);
  }
  @media (max-width: 40rem) {
    .icon {
      display: none;
    }
    nav,
    .page {
      margin-right: 0;
    }
    details {
      margin-left: 0;
    }
  }
  @media (max-width: 22rem) {
    header {
      gap: var(--space-2);
    }
    .brand {
      gap: var(--space-1);
    }
  }
</style>
