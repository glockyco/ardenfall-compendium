<script lang="ts">
  import BugNote from "./BugNote.svelte";
  import type { PageData } from "../../routes/(full)/places/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import { watchFolds } from "./folds.svelte.ts";
  import Groups from "./Groups.svelte";
  import LoreNotes from "./LoreNotes.svelte";
  import { tieMap } from "./maptie.svelte.ts";
  import NewHere from "./NewHere.svelte";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import Rest from "./Rest.svelte";
  import RowList from "./RowList.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";
  import More from "./More.svelte";
  import { atPlace, capitalized, splitPlace } from "./words.ts";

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
  const [before, around] = $derived(splitPlace(data.region?.name ?? ""));
  const everything = $derived(`More ${atPlace(data.name)}`);
  const parts = $derived([
    ...data.lists,
    ...data.beside,
    ...(data.tiles.length > 0 ? [{ id: "places", title: "Places" }] : []),
    ...data.below,
    ...data.groups,
    ...(data.lore.length > 0 || data.faction ? [{ id: "lore", title: "Lore" }] : []),
    ...(data.near.length > 0 ? [{ id: "near", title: "Nearby" }] : []),
    ...(data.rest.length > 0 ? [{ id: "more", title: everything }] : []),
  ]);
  /** What stands beside the map when nothing else does. Without anything at all, the map has the whole width. */
  const stray = $derived(
    data.lists.length + data.beside.length + data.tiles.length > 0
      ? undefined
      : data.below.length > 0
        ? "below"
        : data.near.length > 0
          ? "near"
          : data.rest.length > 0
            ? "rest"
            : undefined,
  );
  const hasMap = $derived(Boolean(data.worldMap ?? data.insides[0]));
  tieMap({ rows: () => all });
</script>

<Head
  {title}
  description={[
    // The entrance of a cave stands there without the name of the cave.
    ...(data.description.includes(data.name) ? [] : [`${title} is a place in ${game}.`]),
    data.description,
  ].join(" ")}
  path="/places/{data.address}"
/>

{#snippet kind()}
  {#if data.isSaid}<!-- The sentence below or the line after this says it. -->
  {:else if data.region}
    <span>
      {data.type && data.type !== "Place" ? `${data.type} ${before}` : capitalized(before)}<a
        href={data.region.href}
      >
        {around}
      </a>
    </span>
  {:else if data.type}<span>{data.type}</span>{/if}
  {#if data.whereabouts.length > 0}<span><Pieces pieces={data.whereabouts} /></span>{/if}
  {#if data.enemies}<span>{data.enemies}</span>{/if}
{/snippet}
{#snippet heading()}
  <Title
    name={data.name}
    addition={data.addition}
    kind={data.enemies ||
    data.whereabouts.length > 0 ||
    (!data.isSaid && (data.region ?? data.type))
      ? kind
      : undefined}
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
      <RowList {rows} />
    </Part>
  {/each}
{/snippet}
{#snippet placeMap()}
  <PlaceMap
    rows={marked}
    first={marked.filter(({ id }) => !id.startsWith("near-"))}
    {centre}
    name={data.name}
    names={data.names}
    worldMap={data.worldMap}
    insides={data.insides}
  />
{/snippet}

{#snippet opening()}
  <Opening pieces={data.opening}>
    {#each data.bugs as { href, text, lastSeen } (href)}
      <BugNote {href} pieces={[{ text }]} {lastSeen} />
    {/each}
    {#if data.islands.length > 0}<p><Pieces pieces={data.islands} /></p>{/if}
    {#each data.closed as pieces (pieces)}<p><Pieces {pieces} /></p>{/each}
    {#each data.spoilers as { title: name, pieces } (name)}
      <More title={name}><p><Pieces {pieces} /></p></More>
    {/each}
    {#if data.start}<NewHere start={data.start} />{/if}
  </Opening>
{/snippet}
{#snippet above()}
  {#if data.entrance}
    <div class="outside">
      {@render opening()}
      <img
        src={data.entrance.src}
        srcset={data.entrance.srcset}
        sizes="(max-width: 62rem) 100vw, 30rem"
        width={data.entrance.width}
        height={data.entrance.height}
        alt="{data.type === 'Interior' ? `The entrance of ${data.name}` : data.name} from outside"
        loading="lazy"
      />
    </div>
  {:else}{@render opening()}{/if}
{/snippet}
{#snippet near(isBeside: boolean)}
  <Part id="near" title="Nearby"><Cards items={data.near} {isBeside} /></Part>
{/snippet}
{#snippet others()}<Rest id="more" title={everything} parts={data.rest} />{/snippet}
{#snippet reputation()}
  <p><a href={data.faction!.href}>Your reputation in {data.faction!.name}</a></p>
{/snippet}
{#snippet below()}
  {#if stray !== "below"}{@render lists(data.below)}{/if}
  {#if data.groups.length > 0}<Groups groups={data.groups} />{/if}
  <LoreNotes
    notes={data.lore}
    story={data.story}
    children={data.faction ? reputation : undefined}
  />
  {#if data.near.length > 0 && stray !== "near"}{@render near(false)}{/if}
  {#if data.rest.length > 0 && stray !== "rest"}{@render others()}{/if}
{/snippet}

<Page
  {parts}
  above={data.opening.length > 0 ||
  data.bugs.length > 0 ||
  data.islands.length > 0 ||
  data.closed.length > 0 ||
  data.entrance
    ? above
    : undefined}
  map={hasMap ? placeMap : undefined}
  isMapMain
  label="Map of {data.name}"
  below={data.below.length +
    data.groups.length +
    data.near.length +
    data.rest.length +
    data.lore.length >
    0 || data.faction
    ? below
    : undefined}
>
  {@render lists(stray === "below" ? data.below : data.lists)}
  {#if stray === "near"}{@render near(true)}{:else if stray === "rest"}{@render others()}{/if}
  {#each data.beside as { id, title: name, cards } (id)}
    <Part {id} title={name}>
      <Cards items={cards} isSlim isBeside />
    </Part>
  {/each}
  {#if data.tiles.length > 0}
    <Part id="places" title="Places">
      <Cards items={data.tiles} />
    </Part>
  {/if}
</Page>

<style>
  .title {
    padding: var(--space-4) var(--sides) 0;
  }
  .outside > :global(.opening) {
    margin-top: 0;
  }
  .outside img {
    display: block;
    width: 100%;
    height: auto;
    clip-path: var(--chipped);
  }
  @media (max-width: 62rem) {
    .outside > :global(.opening) {
      margin-bottom: var(--space-3);
    }
  }
  /* The picture stands beside the sentences in the narrow column of the page, or half of the page would stay empty. */
  @media (min-width: 62.01rem) {
    .outside {
      display: grid;
      grid-template-columns: repeat(12, minmax(0, 1fr));
      column-gap: var(--space-5);
      align-items: start;
    }
    .outside > :global(.opening) {
      grid-column: 1 / span 7;
    }
    .outside img {
      grid-column: 8 / span 5;
    }
  }
</style>
