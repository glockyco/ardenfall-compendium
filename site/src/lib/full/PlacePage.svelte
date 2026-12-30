<script lang="ts">
  import { onMount } from "svelte";
  import type { PageData } from "../../routes/(full)/places/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import { watchFolds } from "./folds.svelte.ts";
  import { toMap } from "./mapover.ts";
  import { toRow } from "./torow.ts";
  import Groups from "./Groups.svelte";
  import { linked, textOf } from "./links.ts";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import Rest from "./Rest.svelte";
  import { figureOf, viewOf } from "./photos.ts";
  import RowList from "./RowList.svelte";
  import type { PlaceCard, Row } from "./rows.ts";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: NonNullable<PageData["listed"]> } = $props();
  const title = $derived(data.addition ? `${data.name} ${data.addition}` : data.name);
  const centre = $derived(
    data.centre && data.type !== "Region" ? { x: data.centre.x, y: data.centre.z } : undefined,
  );
  const shown = $derived([
    ...[...data.lists, ...data.below].flatMap(({ rows }) => rows),
    ...data.near,
    ...data.unlisted,
    ...data.tiles,
    ...[...data.beside, ...data.groups].flatMap(({ cards }) => cards),
  ]);
  const all = $derived([...shown, ...data.rest.flatMap(({ rows }) => rows)]);
  /** Creatures roam everywhere outdoors, so that map shows them only when the reader chooses one. */
  const { isOpened } = watchFolds();
  const marked = $derived([
    ...shown.filter(({ kind }) => data.insides.length > 0 || kind !== "creatures"),
    ...data.rest.flatMap(({ rows }) => rows).filter(isOpened),
  ]);

  /** Most of it lies around an outdoor place and not in it. A region leaves what lies at its places to their pages. */
  const everything = $derived(`More in ${data.name}`);
  /** A few people beside the map are rows, because cards need the width of the page. */
  const rowOfCard = ({ line, names = [], ...card }: PlaceCard): Row => {
    const { kind, picture, icon } = card;
    const look = card.isCutout ? (/^(?:finds)$/.test(kind) ? undefined : figureOf(kind === "creatures" ? "creature" : "person", picture)) : (viewOf(picture) ?? icon); // prettier-ignore
    return { ...card, ...(look ? { look } : {}), lines: line ? [linked(line, names)] : [] };
  };
  const parts = $derived([
    ...data.lists,
    ...data.beside,
    ...(data.tiles.length > 0 ? [{ id: "places", title: "Places" }] : []),
    ...data.below,
    ...data.groups,
    ...(data.near.length > 0 ? [{ id: "near", title: "Nearby" }] : []),
    ...(data.rest.length > 0 ? [{ id: "more", title: everything }] : []),
  ]);
  const hasMap = $derived(Boolean(data.worldMap ?? data.insides[0]));
  let map = $state<PlaceMap>();
  let chosen = $state.raw<(typeof all)[number]>();
  /** The map needs scripts, and so do the buttons that move it. */
  let ready = $state(false);
  let isLost = $state(false);
  onMount(() => (ready = true));

  async function show(id: string) {
    const item = all.find((each) => each.id === id)!;
    chosen = chosen === item ? undefined : item;
    if (!chosen) return;
    await toMap();
    map?.go(item);
  }
  const onShow = $derived(ready && hasMap && !isLost ? show : undefined);
  function pick(id: string | undefined) {
    chosen = all.find((item) => item.id === id);
    void toRow(chosen?.id);
  }
</script>

<Head
  title={titled(title)}
  description={["Map of", title, `in ${game}.`, textOf(data.opening)].join(" ").trim()}
  path="/places/{data.address}"
/>

{#snippet kind()}
  {#if data.region}
    <span>
      {data.type && data.type !== "Place" ? `${data.type} in` : "In"}
      <a href={data.region.href}>{data.region.name}</a>
    </span>
  {:else}{data.type}{/if}
{/snippet}
{#snippet heading()}
  <Title
    name={data.name}
    addition={data.addition}
    kind={!data.isSaid && (data.region ?? data.type) ? kind : undefined}
  />
{/snippet}
{#if !data.picture}<div class="title">{@render heading()}</div>{/if}
{#if data.picture}<Scene
    picture={data.picture}
    position="50% {50 + 100 * (data.picture.sky ?? 0)}%"
    alt={data.name}
  >
    {@render heading()}
  </Scene>{/if}

{#snippet lists(some: typeof data.lists)}
  {#each some as { id, title: name, rows } (id)}
    <Part {id} title={name}>
      <RowList {rows} chosen={chosen?.id} {onShow} />
    </Part>
  {/each}
{/snippet}
{#snippet placeMap()}
  <PlaceMap
    bind:this={map}
    bind:isLost
    rows={marked}
    first={marked.filter(({ id }) => !id.startsWith("near-"))}
    {centre}
    name={data.name}
    {chosen}
    names={data.names}
    worldMap={data.worldMap}
    insides={data.insides}
    onPick={pick}
  />
{/snippet}

{#snippet above()}
  <Opening pieces={data.isListed ? [] : data.opening} unconfirmed={data.unconfirmed}>
    {#if data.faction}
      <p><a href={data.faction.href}>Your reputation in {data.faction.name}</a></p>
    {/if}
  </Opening>
{/snippet}
{#snippet below()}
  {@render lists(data.below)}
  {#if data.groups.length > 0}<Groups groups={data.groups} chosen={chosen?.id} />{/if}
  {#if data.near.length > 0}
    <Part id="near" title="Nearby">
      <Cards items={data.near} chosen={chosen?.id} {onShow} />
    </Part>
  {/if}
  {#if data.rest.length > 0}
    <Rest id="more" title={everything} parts={data.rest} chosen={chosen?.id} {onShow} />
  {/if}
{/snippet}

<Page
  {parts}
  above={(data.opening.length > 0 && !data.isListed) || data.unconfirmed || data.faction
    ? above
    : undefined}
  map={hasMap ? placeMap : undefined}
  isMapMain
  label="Map of {data.name}"
  {chosen}
  below={data.below.length + data.groups.length + data.near.length + data.rest.length > 0
    ? below
    : undefined}
>
  {@render lists(data.lists)}
  {#each data.beside as { id, title: name, cards } (id)}
    <Part {id} title={name}>
      <RowList rows={cards.map(rowOfCard)} chosen={chosen?.id} {onShow} />
    </Part>
  {/each}
  {#if data.tiles.length > 0}
    <Part id="places" title="Places">
      <Cards items={data.tiles} chosen={chosen?.id} {onShow} />
    </Part>
  {/if}
</Page>

<style>
  .title {
    padding: var(--space-4) var(--sides) 0;
  }
</style>
