<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import type { GroundName } from "#lib/map/place.ts";
  import { toMap } from "../mapover.ts";
  import Page from "../Page.svelte";
  import PlaceMap from "../PlaceMap.svelte";
  import type { Photo } from "../photos.ts";
  import type { InsideMap, RowSpot } from "../rows.ts";
  import Scene from "../Scene.svelte";
  import Title from "../Title.svelte";

  /** What the map can show: a row or a card of the page. */
  interface Marked {
    id: string;
    kind: string;
    name: string;
    spots: RowSpot[];
  }
  /** What a part of the page needs to show its rows on the map. */
  export interface Shows {
    chosen: string | undefined;
    onShow: ((id: string) => void) | undefined;
  }
  interface Props {
    head: { title: string; description: string; path: string };
    name: string;
    addition?: string | null;
    picture: Photo | undefined;
    /** The marks from the start. */
    marked: readonly Marked[];
    /** What the first view holds. Without it, all of them. */
    first?: readonly Marked[] | undefined;
    /** What gets its mark when a reader chooses it. */
    others?: readonly Marked[];
    centre?: { x: number; y: number } | undefined;
    names: GroundName[];
    worldMap: string | null;
    insides?: readonly InsideMap[];
    /** Whether the map has the wide column. */
    isMapMain?: boolean;
    isMapFirst?: boolean;
    what?: Snippet;
    above?: Snippet<[Shows]>;
    beside: Snippet<[Shows]>;
    /** Above the map in its column, such as a choice of the hour. */
    overMap?: Snippet<[Shows]>;
    below?: Snippet<[Shows]>;
  }
  /** The scene of a place, its map with what the page lists, and the parts around it. */
  const {
    head,
    name,
    addition = null,
    picture,
    marked,
    first,
    others = [],
    centre,
    names,
    worldMap,
    insides = [],
    isMapMain = true,
    isMapFirst = false,
    what,
    above,
    beside,
    overMap,
    below,
  }: Props = $props();

  let map = $state<PlaceMap>();
  let chosenId = $state<string>();
  let ready = $state(false);
  let isLost = $state(false);
  onMount(() => (ready = true));
  const all = $derived([...marked, ...others]);
  const chosen = $derived(all.find(({ id }) => id === chosenId));
  async function show(id: string) {
    chosenId = chosenId === id ? undefined : id;
    if (!chosen) return;
    await toMap();
    map?.go(chosen);
  }
  function pick(id: string | undefined) {
    chosenId = id;
    const element = id === undefined ? null : document.getElementById(id);
    element?.querySelector("button")?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: "nearest" });
  }
  const hasMap = $derived(Boolean(worldMap ?? insides[0]));
  const shows = $derived<Shows>({
    chosen: chosenId,
    onShow: ready && hasMap && !isLost ? show : undefined,
  });
</script>

<Head title={head.title} description={head.description} path={head.path} />
<Scene {picture} position="50% {50 + 100 * (picture?.sky ?? 0)}%" alt={name}>
  <Title {name} {addition} kind={what} />
</Scene>

{#snippet placeMap()}
  <div class="column">
    {@render overMap?.(shows)}
    <div class="map">
      <PlaceMap
        bind:this={map}
        bind:isLost
        rows={marked}
        {first}
        {centre}
        {name}
        {chosen}
        {names}
        {worldMap}
        {insides}
        onPick={pick}
      />
    </div>
  </div>
{/snippet}
{#snippet top()}{@render above?.(shows)}{/snippet}
{#snippet bottom()}{@render below?.(shows)}{/snippet}

<Page
  above={above && top}
  map={hasMap ? placeMap : undefined}
  {isMapMain}
  {isMapFirst}
  label="Map of {name}"
  chosen={chosen && { id: chosen.id, name: chosen.name }}
  below={below && bottom}
>
  {@render beside(shows)}
</Page>

<style>
  .column {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .map {
    flex: 1;
    min-height: 0;
  }
</style>
