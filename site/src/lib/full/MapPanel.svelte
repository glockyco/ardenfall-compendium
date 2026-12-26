<script lang="ts">
  import Icon from "./Icon.svelte";
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import MapList from "./MapList.svelte";
  import MarkIcon from "./MarkIcon.svelte";
  import { kinds, type Lead, type Mark } from "./marks.ts";
  import type { Look } from "./photos.ts";
  import Rows from "./Rows.svelte";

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
    floor,
    here,
    beside,
    foundWays,
    ways,
    near,
    far,
    onChoose,
    onPoint,
    onBeside,
    onFollow,
    onWay,
    onBack,
    element = $bindable(),
  }: Props = $props();
  const isOpen = $derived(selected !== undefined || found !== undefined || listing);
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
      subject={found?.name}
      marks={some}
      onselect={onChoose}
      onpoint={onPoint}
    />
  {/each}
{/snippet}

<!-- Every picture has its room before it is there. What has none shows its mark in the ring of the cards. -->
{#snippet figure(look: Look | undefined, kind: string, unconfirmed: boolean)}
  <div class="figure" class:drawn={!look || typeof look === "string"}>
    {#if look}<Icon {look} size={typeof look === "string" ? 44 : 56} />
    {:else}<KindIcon id={kind} {unconfirmed} />{/if}
  </div>
{/snippet}

<section class="panel" class:open={isOpen} aria-label="Details" bind:this={element}>
  {#if isOpen}
    <button
      type="button"
      class="close"
      aria-label={selected && (found || listing) ? "Back to the list" : "Close"}
      onclick={onBack}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
    </button>
  {/if}
  {#if selected}
    {@const { row } = selected}
    <div class="about" aria-live="polite">
      <div class="lead" class:wide={row.view}>
        {#if row.view}
          <div class="view" style:--sky={row.view.sky}>
            {#key row.view.src}<img src={row.view.src} alt="" />{/key}
          </div>
        {:else}{@render figure(row.look, row.kind, row.unconfirmed !== undefined)}{/if}
        <div>
          <p class="kind">
            <KindIcon id={row.kind} unconfirmed={row.unconfirmed !== undefined} />
            {found?.name ?? (row.type || kindOf(row.kind).title)}
          </p>
          <h2>
            {#if row.href}<a href={row.href}>{row.name}</a>{:else}{row.name}{/if}
          </h2>
          {#if row.where && row.where !== row.name && row.where !== inside?.name}
            <p class="where">{row.where}</p>
          {/if}
        </div>
      </div>
      {#if floor}<p class="where">{floor}</p>{/if}
      {#each row.lines as line, index (index)}<p>{line}</p>{/each}
      {#if row.unconfirmed}
        <p class="doubt">
          <b>Unconfirmed.</b>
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
        {#each rows as { name, href, look, many, line, value }, at (at)}
          <ListRow
            {name}
            {href}
            look={look ?? ""}
            {many}
            {value}
            lines={line ? [[{ text: line }]] : []}
          />
        {/each}
      </Rows>
      {#if more}
        <p class="more">
          {#if row.href}<a href={row.href}>{more} more</a>{:else}And {more} more{/if}
        </p>
      {/if}
    {/if}
    <MapList marks={here} within={row.name} onselect={onChoose} onpoint={onPoint} />
    {#if beside.length > 1}
      <h3>Also here</h3>
      <ul>
        {#each beside.filter((mark) => mark !== selected) as mark (mark.id)}
          <li>
            <button type="button" onclick={() => onBeside(mark)}>
              <MarkIcon row={mark.row} />
              <span>
                <strong>{mark.row.name}</strong>
                {#if mark.row.lines[0]}<small>{mark.row.lines[0]}</small>{/if}
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {:else if found}
    <div class="lead">
      {#if found.look}{@render figure(found.look, "finds", false)}{/if}
      <h2>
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
    <h2>In view</h2>
    {@render spots("No marks here.")}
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
    padding: var(--space-3) var(--space-3) var(--space-4) 1.25rem;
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
  }
  .panel p {
    margin: 0 0 0.375rem;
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
    padding-right: 1.75rem;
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
    margin: calc(-1 * var(--space-3)) calc(-1 * var(--space-3)) 0 -1.25rem;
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
  .more {
    font-size: var(--text-small);
  }
  .panel h2 {
    margin: 0 0 0.25rem;
    font: 700 var(--title-3) / 1.1 var(--display);
    overflow-wrap: anywhere;
  }
  .panel h3 {
    margin: var(--space-3) 0 0.25rem;
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  .panel .kind {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    color: var(--ink-soft);
  }
  .panel .where {
    margin-bottom: 0.625rem;
    color: var(--ink-soft);
  }
  .panel .elsewhere {
    margin: var(--space-4) 0 0;
    padding-top: var(--space-2);
    border-top: 1px solid var(--line);
    color: var(--ink-soft);
  }
  .panel .doubt {
    margin-top: 0.625rem;
    color: var(--ink-soft);
  }
  .doubt b {
    color: var(--ink);
  }
  .ways {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    margin: 0.625rem 0 0;
  }
  .ways button {
    display: flex;
    flex: none;
    align-items: center;
    gap: 0.375rem;
    height: 2.75rem;
    padding: 0 0.875rem 0 0.5rem;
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
  .panel ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .panel li button {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    width: 100%;
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    line-height: 1.2;
    text-align: left;
    cursor: pointer;
  }
  .panel li button:hover {
    color: var(--beam);
  }
  small {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  /* It takes no room of its own, so that a photo can lie below it. */
  .close {
    position: sticky;
    top: -0.75rem;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: -0.75rem -0.75rem -2rem auto;
    padding: 0;
    border: 0;
    background: var(--panel);
    color: var(--ink-soft);
    cursor: pointer;
  }
  .go {
    min-height: 2.75rem;
    margin: 0.375rem 0 0;
    padding: 0 1.125rem;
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
  .close:hover {
    color: var(--beam);
  }
  .close svg {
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
      margin-inline: -1.25rem calc(-1 * var(--space-3));
      padding-inline: 1.25rem var(--space-3);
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
  }
</style>
