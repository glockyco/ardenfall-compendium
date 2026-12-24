<script lang="ts">
  import { page } from "$app/state";
  import type { PageData } from "../../routes/(full)/items/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import Facts from "#lib/full/Facts.svelte";
  import Icon from "#lib/full/Icon.svelte";
  import ItemLink from "#lib/full/ItemLink.svelte";
  import Recipe from "#lib/full/Recipe.svelte";
  import SourceTable from "#lib/full/SourceTable.svelte";
  import SpotMap from "#lib/full/SpotMap.svelte";
  import { bookPictureUrl, iconUrl, tintOf } from "#lib/full/pictures.ts";
  import { kindOf, listUrl } from "#lib/full/kinds.ts";
  import {
    confirmed,
    easiest,
    explanations,
    gist,
    goTo,
    groupOf,
    idOf,
    isUnconfirmed,
    numbers,
    placeKey,
  } from "#lib/full/sources.ts";
  import type { Source } from "#lib/full/sources.ts";

  const { data }: { data: PageData } = $props();
  const item = $derived(data.item);
  const many = $derived(item.versions.length > 1);
  /** The headings inside a version, below its name if it has one. */
  const part = $derived(many ? "h3" : "h2");
  const title = $derived(item.addition ? `${item.name} (${item.addition})` : item.name);
  const ids = $derived(item.versions.map(idOf));

  // Without scripts every version stays on the page. With them, one is shown at a time.
  let picked = $state<number>();
  let all = $state.raw<Source[][]>();
  let failed = $state(false);
  let opened = $state<Record<number, boolean>>({});
  let unsure = $state<Record<number, boolean>>({});
  let map = $state<SpotMap>();
  let table = $state<HTMLElement>();

  /** The first version that a player can get, or the first of all. */
  const first = $derived.by(() => {
    const sure = item.versions.findIndex(({ total }) => total > 0);
    return Math.max(sure < 0 ? item.versions.findIndex((v) => v.unconfirmedTotal > 0) : sure, 0);
  });
  const now = $derived(picked ?? first);
  const version = $derived(item.versions[now]!);
  const listed = $derived(opened[now] && all?.[now] ? confirmed(all[now]) : version.sources);
  const numbered = $derived(numbers(version.sources));
  /** One pin for each number, at the first spot of its place. */
  const pins = $derived(
    [...numbered].flatMap(([key, number]) => {
      const source = version.sources.find((candidate) => placeKey(candidate) === key);
      const spot = source && goTo(source)[0];
      return spot ? [{ number, name: source.place?.name ?? "", x: spot.x, y: spot.z }] : [];
    }),
  );
  const dots = $derived(
    listed.flatMap((source) =>
      goTo(source).map(({ x, z }) => ({ x, y: z, certain: groupOf(source) === "certain" })),
    ),
  );

  // The address names a version, also when a link on the same page or the search changes it.
  $effect(() => {
    const at = ids.indexOf(page.url.hash.slice(1));
    if (at >= 0) picked = at;
    else picked ??= first;
  });

  function pick(event: MouseEvent, index: number) {
    event.preventDefault();
    picked = index;
    history.replaceState(history.state, "", `#${ids[index]}`);
  }

  /** Shows the rest of the sources, or the unconfirmed ones. */
  async function open(event: MouseEvent, index: number, which: Record<number, boolean>) {
    event.preventDefault();
    try {
      if (!all) {
        const response = await fetch(`/items/${item.address}/sources.json`);
        if (!response.ok) throw new Error(`${response.status}`);
        all = (await response.json()) as Source[][];
      }
      which[index] = true;
    } catch {
      failed = true;
    }
  }

  function toMap(number: number) {
    map?.go(number);
    const pane = document.getElementById("map");
    const box = pane?.getBoundingClientRect();
    if (box && (box.bottom > innerHeight || box.top < 0)) pane?.scrollIntoView({ block: "center" });
  }
  function toRow(number: number) {
    const row = [...(table?.querySelectorAll("button") ?? [])].find(
      (button) => button.offsetParent && button.textContent?.trim() === String(number),
    );
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "center" });
    map?.go(number);
  }
  const uses = $derived(item.uses);
  const used = $derived(uses.ingredientOf.length + uses.opens.length + uses.quests.length > 0);
</script>

<Head
  title="{title} - Ardenfall Compendium"
  description="Sources, price and effects of {title} in Ardenfall."
/>

<div class="page" style:--tint={tintOf(item.icon)}>
  <header>
    {#if item.icon}<span class="drawing"><Icon src={iconUrl(item.icon)} size={96} /></span>{/if}
    <div>
      <h1>{title}</h1>
      <p><a href={listUrl(kindOf(item.type))}>{item.type}</a></p>
    </div>
  </header>

  {#if many}
    <nav aria-label="Versions">
      <ul class="versions">
        {#each item.versions as each, index (index)}
          <li>
            <a
              href="#{ids[index]}"
              aria-current={picked === index ? "true" : undefined}
              onclick={(event) => pick(event, index)}
            >
              <strong>{each.label ?? each.name}</strong>
              <span>{gist(each.facts)}</span>
              <small>
                {each.total === 0 && each.unconfirmedTotal > 0
                  ? "Unconfirmed"
                  : easiest(each.sources)}
              </small>
            </a>
          </li>
        {/each}
      </ul>
    </nav>
  {/if}

  <div class="columns" class:alone={pins.length === 0}>
    <div class="text" bind:this={table}>
      {#each item.versions as each, index (index)}
        <section id={ids[index]} hidden={picked !== undefined && picked !== index}>
          {#if many}<h2>{each.name}</h2>{/if}
          <Facts facts={each.facts} />
          {#if each.facts.teaches}
            <svelte:element this={part} class="part">
              Teaches {each.facts.teaches.name}
            </svelte:element>
            <Recipe recipe={each.facts.teaches} icons={data.icons} />
          {/if}
          {#if each.facts.book}
            {@const { raises } = each.facts.book}
            {#if raises}
              <p class="raises">
                Raises {raises.name} by {raises.by} the first time you read it to the end.
              </p>
            {/if}
          {/if}

          <svelte:element this={part} class="part">Sources</svelte:element>
          {#if each.withoutSource}
            <p class="none">{each.withoutSource}</p>
          {:else if each.total === 0}
            <p class="none">No confirmed source.</p>
          {:else}
            <div class="table">
              <SourceTable
                sources={picked === index ? listed : each.sources}
                label="Sources of {each.name}"
                numbers={numbers(each.sources)}
                totals={opened[index] ? undefined : each.groups}
                onShow={picked === index ? toMap : undefined}
              />
            </div>
            {#if each.total > each.sources.length && !opened[index]}
              <p class="more">
                <a
                  class="button quiet"
                  href="/items/{item.address}/all#{ids[index]}"
                  onclick={(event) => open(event, index, opened)}
                >
                  All {each.total} sources
                </a>
                {#if failed}<span role="alert">The list didn't load. Try again.</span>{/if}
              </p>
            {/if}
            <dl class="rule">
              {#each explanations(picked === index ? listed : each.sources) as [short, text] (short)}
                <div>
                  <dt>{short}:</dt>
                  <dd>{text}</dd>
                </div>
              {/each}
            </dl>
            {#if each.sources.some((source) => source.kind === "shop")}
              <p class="rule">
                Prices are for one item and a new character. Higher Speech and Charisma lower them.
              </p>
            {/if}
          {/if}
          {#if each.unconfirmedTotal > 0}
            {#if unsure[index] && all}
              <svelte:element this={many ? "h4" : "h3"} class="unsure">
                Unconfirmed sources
              </svelte:element>
              <div class="table">
                <SourceTable
                  sources={all[index]!.filter(isUnconfirmed)}
                  label="Unconfirmed sources of {each.name}"
                />
              </div>
            {:else}
              <p class="more">
                <a
                  href="/items/{item.address}/all#{ids[index]}"
                  onclick={(event) => open(event, index, unsure)}
                >
                  {each.unconfirmedTotal} unconfirmed
                  {each.unconfirmedTotal === 1 ? "source" : "sources"}
                </a>
              </p>
            {/if}
          {/if}
          {#each each.sources as source, at (at)}
            {#if source.recipe}
              <svelte:element this={part} class="part">
                Recipe: {source.recipe.name}
              </svelte:element>
              <Recipe recipe={source.recipe} icons={data.icons} />
            {/if}
          {/each}
          {#if each.facts.book}
            {@const { pages, pictureSha256 } = each.facts.book}
            <details class="book" open={pages.length === 1}>
              <summary>Text{pages.length > 1 ? ` (${pages.length} pages)` : ""}</summary>
              {#if pictureSha256}
                <img
                  src={bookPictureUrl(pictureSha256)}
                  alt="A drawing in the book"
                  loading="lazy"
                />
              {/if}
              {#each pages as text, at (at)}<p>{text}</p>{/each}
            </details>
          {/if}
        </section>
      {/each}

      {#if used}
        <section>
          <svelte:element this={part} class="part">Uses</svelte:element>
          <ul class="uses">
            {#each uses.opens as lock, at (at)}
              <li>
                Opens the {lock.name} in {lock.place.name}{#if lock.place.entrances[0]}, way in: {lock
                    .place.entrances[0].place}{/if}
                {#if lock.unconfirmed}<small>Unconfirmed. {lock.unconfirmed}</small>{/if}
              </li>
            {/each}
            {#each uses.quests as { quest, text }, at (at)}
              <li>
                {#if quest}<b>{quest}:</b>{/if}
                {text}
              </li>
            {/each}
            {#each uses.ingredientOf as { recipe, count, as }, at (at)}
              <li>
                {count} for <ItemLink to={recipe} icons={data.icons} />
                {#if as}<small>as {as}</small>{/if}
              </li>
            {/each}
          </ul>
        </section>
      {/if}
    </div>
    {#if pins.length > 0}
      <div class="map" id="map">
        {#if picked !== undefined}<SpotMap
            bind:this={map}
            address={item.address}
            {pins}
            {dots}
            names={data.names}
            onPick={toRow}
          />{/if}
      </div>
    {/if}
  </div>
</div>

<style>
  .page {
    padding: var(--space-4) var(--sides) var(--space-6);
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  header p {
    margin-top: 0.3rem;
    color: var(--ink-soft);
  }
  h1 {
    font-size: var(--title-2);
  }
  /* The colour of the item glows behind its drawing. */
  .drawing {
    flex: none;
    padding: 0.75rem;
    background: radial-gradient(
      circle,
      color-mix(in srgb, var(--tint) 26%, transparent),
      transparent 70%
    );
  }
  .versions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr));
    gap: 2px;
    margin-top: var(--space-4);
  }
  .versions a {
    display: grid;
    align-content: start;
    height: 100%;
    padding: 0.6rem 0.9rem 0.7rem;
    border-left: 4px solid var(--line);
    background: var(--panel);
    color: var(--ink);
    line-height: 1.3;
    text-decoration: none;
  }
  .versions a:hover {
    background: var(--panel-raised);
  }
  .versions [aria-current] {
    border-color: var(--beam);
    background: var(--panel-raised);
  }
  .versions small {
    color: var(--ink-soft);
    font-size: 1rem;
  }
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(20rem, 27rem);
    gap: var(--space-5);
    margin-top: var(--space-4);
  }
  .alone {
    grid-template-columns: minmax(0, 60rem);
  }
  .text {
    container-type: inline-size;
  }
  section + section {
    margin-top: var(--space-5);
  }
  h2:not(.part) {
    margin-bottom: var(--space-2);
    font-size: var(--title-3);
  }
  .part {
    margin: var(--space-5) 0 var(--space-3);
    font-size: var(--title-3);
  }
  .map {
    position: sticky;
    top: calc(var(--header) + 1rem);
    height: min(44rem, calc(100svh - var(--header) - 2rem));
  }
  .none {
    font-size: var(--text-lead);
  }
  .more {
    margin-top: var(--space-3);
  }
  .unsure {
    margin: var(--space-4) 0 var(--space-2);
    font: 700 1.5rem/1.1 var(--display);
  }
  .rule,
  .raises {
    margin-top: var(--space-3);
  }
  .rule {
    color: var(--ink-soft);
    font-size: 1rem;
  }
  dt,
  dd {
    display: inline;
    margin: 0;
  }
  dt {
    font-weight: 800;
  }
  .book {
    max-width: 40rem;
    margin-top: var(--space-5);
  }
  summary {
    min-height: 2.75rem;
    color: var(--link);
    font-weight: 800;
    cursor: pointer;
  }
  .book p {
    margin-bottom: var(--space-3);
    white-space: pre-line;
  }
  .uses li {
    padding: 0.4rem 0;
    border-bottom: 1px solid var(--line);
  }
  .uses small {
    color: var(--ink-soft);
    font-size: 1rem;
  }
  @media (max-width: 62rem) {
    .columns {
      grid-template-columns: minmax(0, 1fr);
    }
    .map {
      position: static;
      height: auto;
    }
    .map :global(.frame) {
      flex: none;
      height: min(110vw, 32rem);
    }
  }
  @media (max-width: 40rem) {
    .drawing {
      padding: 0;
    }
    .drawing :global(img) {
      width: 4.5rem;
      height: 4.5rem;
    }
  }
</style>
