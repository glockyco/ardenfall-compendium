<script lang="ts">
  import { page } from "$app/state";
  import Search from "#lib/full/Search.svelte";
  import type { MenuEntry } from "../../menu.ts";
  import { aboutPath, siteName } from "#lib/site.ts";
  import Mark from "../Mark.svelte";
  import MenuSuns from "../MenuSuns.svelte";
  import type { Draft } from "./draft.svelte.ts";
  import { outside } from "./icons.ts";
  import Round from "./Round.svelte";
  import Stage from "./Stage.svelte";
  import Wide from "./Wide.svelte";

  const { current, draft }: { current: string; draft: Exclude<Draft, "now"> } = $props();
  const lab = $derived(page.data.lab!);
  const all = $derived(lab.all);
  const round = $derived(lab.round);
  interface Group {
    name: string;
    entries: MenuEntry[];
    isItems?: true;
  }
  const bar = $derived.by((): (MenuEntry | Group)[] => {
    const { quests, map, items, places, people, creatures, factions, character, spells, rules, achievements, lore, words, books, pictures } = all; // prettier-ignore
    if (draft === "wall")
      return [quests, map, lab.groups[0]!, { name: "Items", entries: lab.kinds, isItems: true }, lab.groups[1]!]; // prettier-ignore
    if (draft === "stage")
      return [quests, map, items, { name: "World", entries: [places, people, creatures, factions] }, { name: "Character", entries: [character, spells, rules, achievements] }, { name: "Lore", entries: [{ ...lore, name: "Questions" }, words, books, pictures] }]; // prettier-ignore
    return [quests, map, items, places, people, creatures, spells, { ...rules, name: "Mechanics" }, lore]; // prettier-ignore
  });
  const isGroup = (each: MenuEntry | Group): each is Group => "entries" in each;
  const known = $derived(bar.flatMap((each) => (isGroup(each) ? each.entries : each)));
  const here = $derived([...known, ...Object.values(all)].filter(({ href }) => current === href || current.startsWith(`${href}/`)).toSorted((a, b) => b.href.length - a.href.length)[0]?.href); // prettier-ignore
  const doors = $derived([round.quests, round.map, round.items, round.places, round.people, round.creatures, round.spells, round.rules, round.lore]); // prettier-ignore
  const rest = $derived([all.factions, all.character, all.achievements, all.words, all.pictures, all.where]); // prettier-ignore

  const ways = $derived([round.quests, all.map, round.items, all.places, all.people, all.creatures, all.spells, all.rules, all.lore]); // prettier-ignore

  let nav: HTMLElement;
  const open = () => nav.querySelectorAll<HTMLDetailsElement>("details[open]");
  function onkeydown(event: KeyboardEvent) {
    const [own] = open();
    if (event.key !== "Escape" || !own) return;
    own.open = false;
    own.querySelector("summary")!.focus();
  }
  function left(target: EventTarget | null) {
    for (const own of open()) if (target instanceof Node && !own.contains(target)) own.open = false;
  }
</script>

<!-- A page that comes back with the button "Back" would still show its menu open. -->
<svelte:window
  onpageshow={() => open().forEach((own) => (own.open = false))}
  onpointerdown={(event) => left(event.target)}
/>

{#snippet link({ name, href }: MenuEntry)}
  <a class="page" {href} aria-current={href === here ? "page" : undefined}>{name}</a>
{/snippet}
{#snippet more()}
  <ul class="rest">
    <li><a href={aboutPath}>About</a></li>
    {#each outside as { name, href } (href)}<li><a {href}>{name}</a></li>{/each}
  </ul>
{/snippet}
{#snippet wall(entries: MenuEntry[])}
  <ul class="wall" class:four={entries.length % 4 === 0}>
    {#each entries as entry (entry.href)}
      <li>
        <Wide {entry} isHere={entry.href === here} isLarge sizes="(max-width: 62rem) 50vw, 30rem" />
      </li>
    {/each}
  </ul>
{/snippet}
{#snippet everything()}
  <div class="doors">
    <ul class="suns">
      {#each doors as entry (entry.href)}<li>
          <Round {entry} isHere={entry.href === here} />
        </li>{/each}
    </ul>
    <ul class="also">
      {#each rest as { name, href } (href)}<li>
          <a {href} aria-current={href === here ? "page" : undefined}>{name}</a>
        </li>{/each}
    </ul>
    {@render more()}
  </div>
{/snippet}

<header class="is-{draft}">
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
      {#each bar as each (each.name)}
        {#if isGroup(each)}
          <details name="site">
            <summary class="page" class:here={each.entries.some(({ href }) => href === here)}>
              {each.name}
            </summary>
            <div class="drawer" class:items={each.isItems}>
              {#if each.isItems}<MenuSuns entries={each.entries} at={here} most={[7, 7, 7, 7]} />
              {:else if draft === "stage"}<Stage entries={each.entries} {here} />
              {:else}{@render wall(each.entries)}{/if}
            </div>
          </details>
        {:else}{@render link(each)}{/if}
      {/each}
      {#if draft === "doors"}
        <details class="more" name="site">
          <summary class="page" class:here={rest.some(({ href }) => href === here)}>More</summary>
          <div class="drawer"><Stage entries={rest} {here} /></div>
        </details>
      {/if}
    </div>

    <details class="all" name="site">
      <summary class="page">Menu</summary>
      <div class="drawer">
        {#if draft === "doors"}{@render everything()}
        {:else if draft === "wall"}
          <ul class="wall first">
            {#each [round.quests, all.map, round.items] as entry (entry.href)}<li>
                <Round {entry} isHere={entry.href === here} />
              </li>{/each}
          </ul>
          {#each bar as each (each.name)}{#if isGroup(each) && !each.isItems}<h2>{each.name}</h2>
              {@render wall(each.entries)}{/if}{/each}
          {@render more()}
        {:else}
          <ul class="wall first">
            {#each [round.quests, all.map, round.items] as entry (entry.href)}<li>
                <Round {entry} isHere={entry.href === here} />
              </li>{/each}
          </ul>
          {#each bar as each (each.name)}{#if isGroup(each)}<Stage
                entries={each.entries}
                {here}
                title={each.name}
              />{/if}{/each}
          {@render more()}
        {/if}
      </div>
    </details>
    <Search {ways} />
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
  header::after {
    content: "";
    position: absolute;
    inset: calc(100% - 1px) 0 auto;
    height: 1.1rem;
    background: var(--ground-deep);
    mask: url("../../assets/brush-edge.svg") 0 100% / auto 100% repeat-x;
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
    transition: opacity var(--quick);
  }
  .page:is(:hover, [aria-current], .here)::after,
  [open] > .page::after {
    opacity: 1;
  }
  nav:has([open]) .page:is(.here, [aria-current]):not(:hover, [open] > *)::after {
    opacity: 0;
  }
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
  .wall {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
  }
  .four {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .wall li {
    height: clamp(8rem, 14vw, 12.5rem);
  }
  .suns {
    display: flex;
    justify-content: space-between;
    --round: clamp(5.5rem, 8vw, 8rem);
  }
  .also {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0 var(--space-5);
    margin-top: var(--space-4);
    padding-top: var(--space-3);
    border-top: 1px solid var(--line);
  }
  .also a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    font: var(--font-group);
  }
  .also a:is(:hover, [aria-current]) {
    color: var(--beam);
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
  .all {
    display: none;
  }
  /* Nine names need the room of the word "Search". */
  @media (min-width: 62.01rem) and (max-width: 74rem) {
    .is-doors nav > :global(.open) {
      justify-content: center;
      width: 2.75rem;
      margin-left: 0;
      padding: 0;
    }
    .is-doors nav > :global(.open :is(span, kbd)) {
      display: none;
    }
  }
  @media (max-width: 62rem) {
    .bar {
      display: none;
    }
    .all {
      display: block;
    }
    .drawer {
      padding: var(--space-3) var(--gutter) var(--space-4);
    }
    .wall.first li {
      height: auto;
      --round: 6rem;
    }
    .suns {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--space-3) var(--space-2);
      --round: clamp(4.75rem, 21vw, 8rem);
    }
    .also {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0 var(--space-3);
      margin-top: var(--space-3);
    }
    .also a {
      font: var(--font-tile);
    }
  }
  @media (max-width: 40rem) {
    .wall:not(.first) {
      grid-template-columns: 1fr 1fr;
    }
    .wall:not(.first) li {
      height: 5.25rem;
    }
    .first li {
      --round: 5rem;
    }
  }
</style>
