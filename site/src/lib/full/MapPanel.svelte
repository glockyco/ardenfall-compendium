<script lang="ts">
  import { unconfirmedPath } from "#lib/site.ts";
  import Hours from "./Hours.svelte";
  import Icon from "./Icon.svelte";
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import MapList from "./MapList.svelte";
  import MapRow from "./MapRow.svelte";
  import { kinds, type Lead, type Mark } from "./marks.ts";
  import type { Look } from "./photos.ts";
  import Rows from "./Rows.svelte";
  import Tag from "./Tag.svelte";
  import { UNCONFIRMED_HINT } from "./words.ts";

  /** What the reader has looked for. */
  interface Found {
    name: string;
    href?: string;
    look?: Look;
  }
  interface Props {
    selected: Mark | undefined;
    found: Found | undefined;
    /** Whether the list of the marks in view is open. */
    listing: boolean;
    /** The interior that the map shows. */
    inside: { name: string } | undefined;
    /** The way by which the reader came into it. */
    entry: Mark | undefined;
    /** The floor of the chosen mark, when the others don't show it. */
    floor: string | undefined;
    /** What stands at the chosen place. */
    here: Mark[];
    /** The marks that a press can't tell from the chosen one. */
    beside: readonly Mark[];
    /** The kinds of ways to what was found, and those that the reader wants to see. */
    foundWays: readonly string[];
    ways: readonly string[];
    /** The lists of marks in view and out of it. */
    near: Mark[];
    far: Mark[];
    /** The part of the day that the map shows, by its id. */
    hour: string | undefined;
    onHour: (id: string) => void;
    onChoose: (mark: Mark) => void;
    onPoint: (mark: Mark | undefined) => void;
    onBeside: (mark: Mark) => void;
    onFollow: (lead: Lead) => void;
    onWay: (id: string) => void;
    onBack: () => void;
    element?: HTMLElement | undefined;
  }
  let {
    selected,
    found,
    listing,
    inside,
    entry,
    floor,
    here,
    beside,
    foundWays,
    ways,
    near,
    far,
    hour,
    onHour,
    onChoose,
    onPoint,
    onBeside,
    onFollow,
    onWay,
    onBack,
    element = $bindable(),
  }: Props = $props();
  /** On a phone a list opens low, so that the map keeps its room, until the reader pulls it up. */
  let isTall = $state(false);
  const isList = $derived(selected === undefined && (found !== undefined || listing));
  $effect(() => {
    void found;
    void listing;
    isTall = false;
  });
  const isOpen = $derived(selected !== undefined || found !== undefined || listing);
  /** Whether the chosen mark says all of it, such as that of a merchant beside the one of their shop. */
  const isSaid = (mark: Mark, { row }: Mark) =>
    mark.row === row ||
    (row.href !== undefined &&
      mark.row.href === row.href &&
      mark.row.lines.every((line) => row.lines.includes(line)));
  /** What a press can't tell from the chosen mark, without what the panel lists already. */
  const others = $derived(
    beside.filter(
      (mark) => !(selected && isSaid(mark, selected)) && !here.some(({ row }) => row === mark.row),
    ),
  );
  let heading = $state<HTMLElement>();
  /** Moves the focus to the name of what the panel shows, which also reads it out to who can't see it. */
  export const focus = () => heading?.focus({ preventScroll: true });
  const kindOf = (id: string) => kinds.find((kind) => kind.id === id)!;
</script>

{#snippet spots(nothing: string)}
  {#if near.length === 0 && (listing || far.length === 0)}<p class="where">{nothing}</p>{/if}
  {#each [near, far] as some, at (at)}
    {#if at === 1 && far.length > 0 && (near.length > 0 || listing)}
      <p class="elsewhere">Out of view</p>
    {/if}
    <MapList
      within={inside?.name}
      isByPlace={found !== undefined}
      marks={some}
      onselect={onChoose}
      onpoint={onPoint}
    />
  {/each}
{/snippet}

<!-- Every picture has its room before it is there. What has none shows its mark in the ring of the cards. -->
{#snippet figure(look: Look | undefined, kind: string, unconfirmed: boolean)}
  <div class="figure" class:drawn={!look || typeof look === "string"}>
    {#if look}<Icon {look} size={56} />
    {:else}<KindIcon id={kind} {unconfirmed} />{/if}
  </div>
{/snippet}

<section
  class="panel"
  class:open={isOpen}
  class:low={isList && !isTall}
  aria-label="Details"
  bind:this={element}
>
  {#if isOpen}
    <div class="tools">
      {#if isList}
        <button
          type="button"
          class="pull"
          aria-expanded={isTall}
          aria-label={isTall ? "Show less of the list" : "Show more of the list"}
          onclick={() => (isTall = !isTall)}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 13l6-6 6 6" /></svg>
        </button>
      {/if}
      <button
        type="button"
        class="close"
        aria-label={selected && (found || listing) ? "Back to the list" : "Close"}
        onclick={onBack}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
      </button>
    </div>
  {/if}
  {#if selected}
    {@const { row } = selected}
    <div class="about">
      <div class="lead" class:wide={row.view}>
        {#if row.view}
          <div class="view" style:--sky={row.view.sky}>
            {#key row.view.src}<img src={row.view.src} alt="" />{/key}
          </div>
        {:else}{@render figure(row.look, row.kind, row.unconfirmed !== undefined)}{/if}
        <div>
          <p class="kind">
            <KindIcon id={row.kind} unconfirmed={row.unconfirmed !== undefined} />
            {found?.name ?? (row.type || kindOf(row.kind).one)}
          </p>
          <h2 tabindex="-1" bind:this={heading}>
            {#if row.href}<a href={row.href}>{row.name}</a>{:else}{row.name}{/if}
          </h2>
          {#if row.where && row.where !== row.name && row.where !== inside?.name}
            <p class="where">
              {#if row.whereHref}<a href={row.whereHref}>{row.where}</a>{:else}{row.where}{/if}
            </p>
          {/if}
        </div>
      </div>
      {#if floor}<p class="where">{floor}</p>{/if}
      {#if selected === entry}<p>You enter here.</p>{/if}
      {#each row.lines as line, index (index)}<p>{line}</p>{/each}
      {#if row.crime}
        <p><Tag text={row.crime} isCrime /></p>
      {/if}
      {#if row.hours}
        {@const part = row.hours.find(({ id }) => id === hour)}
        <div class="day">
          <Hours hours={row.hours} chosen={hour} onShow={onHour} />
          {#if part}<p><strong>{part.value}</strong><br />{part.name}</p>{/if}
        </div>
      {/if}
      {#if row.unconfirmed}
        <p class="doubt">
          <a href={unconfirmedPath} title={UNCONFIRMED_HINT}>Unconfirmed</a>.
          {row.unconfirmed}
        </p>
      {/if}
      {#if row.leads}
        {@const { leads } = row}
        <button type="button" class="go" onclick={() => onFollow(leads)}>
          {leads.to === "inside"
            ? `Map of ${leads.name}`
            : leads.to === "world"
              ? "Show on the world map"
              : "Show the other end"}
        </button>
      {/if}
    </div>
    {#if selected.holds}
      {@const { title, rows, more } = selected.holds}
      <h3>{title}</h3>
      <Rows>
        {#each rows as { name, href, look, many, line, value, crime }, at (at)}
          <ListRow
            {name}
            {href}
            look={look ?? ""}
            {many}
            {value}
            tags={crime ? [{ text: crime, isCrime: true }] : []}
            lines={line ? [[{ text: line }]] : []}
          />
        {/each}
      </Rows>
      {#if typeof more === "string"}<p class="more">{more}</p>
      {:else if more}
        <p class="more"><a href={row.href}>{more} more</a></p>
      {/if}
    {/if}
    {#if here.length > 0}
      {#if found}<h3>Also in {row.where}</h3>{/if}
      <MapList
        marks={here}
        within={found ? row.where : row.name}
        onselect={onChoose}
        onpoint={onPoint}
      />
    {/if}
    {#if others.length > 0}
      <h3>Also here</h3>
      <Rows>
        {#each others as mark (mark.id)}
          <MapRow {mark} onSelect={() => onBeside(mark)} />
        {/each}
      </Rows>
    {/if}
  {:else if found}
    <div class="lead">
      {#if found.look}{@render figure(found.look, "finds", false)}{/if}
      <h2 tabindex="-1" bind:this={heading}>
        {#if found.href}<a href={found.href}>{found.name}</a>{:else}{found.name}{/if}
      </h2>
    </div>
    {#if foundWays.length > 1}
      <div class="ways" role="group" aria-label="Ways">
        {#each foundWays as id (id)}
          <button type="button" aria-pressed={ways.includes(id)} onclick={() => onWay(id)}>
            <KindIcon {id} />{kindOf(id).title}
          </button>
        {/each}
      </div>
    {/if}
    {@render spots("No known place.")}
  {:else if listing}
    <h2 tabindex="-1" bind:this={heading}>In view</h2>
    {@render spots("Nothing here.")}
  {/if}
</section>

<style>
  .panel {
    position: absolute;
    top: var(--panel-top);
    left: var(--start);
    z-index: 3;
    width: 21rem;
    max-height: calc(100% - var(--panel-top) - var(--edge));
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--space-3) var(--space-3) var(--space-4) var(--space-3);
    background: var(--panel);
    opacity: 0;
    visibility: hidden;
    transition:
      opacity var(--quick),
      visibility var(--quick);
  }
  .panel.open {
    opacity: 1;
    visibility: visible;
    /* At once, because the focus moves to its name as it opens. */
    transition: opacity var(--quick);
  }
  .panel p {
    margin: 0 0 var(--space-1);
  }
  /* Keeps the margin of a photo from falling together with that of the button above it. */
  .about {
    display: flow-root;
  }
  .lead {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin-bottom: var(--space-2);
  }
  .lead p:last-child {
    margin: 0;
  }
  .lead:not(.wide) > div:last-child {
    padding-right: var(--space-4);
  }
  .lead > div:last-child {
    min-width: 0;
  }
  .figure {
    flex: none;
    display: grid;
    place-items: center;
    width: 5.25rem;
    height: 5.25rem;
  }
  .drawn {
    position: relative;
  }
  .drawn::before {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--line-control);
    mask: url("../assets/brush-ring.svg") 50% 50% / 100% no-repeat;
  }
  .drawn > :global(svg) {
    width: 2.5rem;
    height: 2.5rem;
  }
  /* The photo of a place goes from edge to edge of the panel, below the button that closes it. */
  .view {
    position: relative;
    height: 11rem;
    margin: calc(-1 * var(--space-3)) calc(-1 * var(--space-3)) 0;
    overflow: hidden;
    background: var(--panel-raised);
  }
  .view img {
    position: absolute;
    inset: auto 0 0;
    width: 100%;
    height: calc(100% / (1 - var(--sky, 0)));
    object-fit: cover;
  }
  .wide {
    display: block;
  }
  .view + div {
    margin-top: var(--space-3);
  }
  .day {
    display: grid;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .more {
    font-size: var(--text-small);
  }
  .panel h2 {
    margin: 0 0 var(--space-0);
    font: 700 var(--title-3) / 1.1 var(--display);
    overflow-wrap: anywhere;
  }
  .panel h3 {
    margin: var(--space-4) 0 var(--space-3);
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  .panel .kind {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--ink-soft);
  }
  .panel .where {
    margin-bottom: var(--space-2);
    color: var(--ink-soft);
  }
  .panel .elsewhere {
    margin: var(--space-4) 0 0;
    padding-top: var(--space-2);
    border-top: 1px solid var(--line);
    color: var(--ink-soft);
  }
  .panel .doubt {
    margin-top: var(--space-2);
    color: var(--ink-soft);
  }
  .doubt a {
    color: var(--ink);
  }
  .ways {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin: var(--space-2) 0 0;
  }
  .ways button {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    height: 2.75rem;
    padding: 0 var(--space-3) 0 var(--space-2);
    border: 0;
    background: var(--ground-deep);
    clip-path: var(--chipped);
    color: var(--ink-soft);
    font: inherit;
    font-size: var(--text-small);
    white-space: nowrap;
    cursor: pointer;
  }
  .ways button[aria-pressed="true"] {
    background: var(--panel-raised);
    color: var(--ink);
    font-weight: 800;
  }
  .ways button:hover {
    color: var(--beam);
  }
  :is(.ways button, .go):focus-visible {
    outline-offset: -4px;
  }
  /* It takes no room of its own, so that a photo can lie below it. */
  .tools {
    position: sticky;
    top: -0.75rem;
    z-index: 1;
    display: flex;
    justify-content: end;
    height: 2.75rem;
    margin: -0.75rem -0.75rem -2rem 0;
    pointer-events: none;
  }
  .tools button {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    background: var(--panel);
    color: var(--ink-soft);
    cursor: pointer;
    pointer-events: auto;
  }
  .tools .pull {
    display: none;
  }
  .pull[aria-expanded="true"] svg {
    rotate: 180deg;
  }
  .go {
    min-height: 2.75rem;
    margin: var(--space-1) 0 0;
    padding: 0 var(--space-3);
    border: 0;
    background: var(--beam);
    clip-path: var(--chipped);
    color: var(--ink-dark);
    font: inherit;
    font-weight: 800;
    cursor: pointer;
  }
  .go:hover {
    background: var(--beam-core);
  }
  .tools button:hover {
    color: var(--beam);
  }
  .tools svg {
    width: 1.25rem;
    height: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
  }
  @media (max-width: 40rem) {
    /* The map keeps its room, so the photo stands beside the name. */
    .wide {
      display: flex;
    }
    .view {
      flex: none;
      width: 8.25rem;
      height: 5.5rem;
      margin: 0;
      clip-path: var(--chipped);
    }
    .view + div {
      margin-top: 0;
    }
    .ways {
      flex-wrap: nowrap;
      margin-inline: calc(-1 * var(--space-3));
      padding-inline: var(--space-3) var(--space-3);
      overflow-x: auto;
      scrollbar-width: none;
    }
    .panel {
      top: auto;
      right: 0;
      bottom: 0;
      left: 0;
      width: auto;
      max-height: 42%;
    }
    .low {
      max-height: 11rem;
    }
    .tools .pull {
      display: grid;
    }
  }
</style>
