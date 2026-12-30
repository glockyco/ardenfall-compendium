<script lang="ts">
  import type { Snippet } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import type { GroundName } from "#lib/map/place.ts";
  import { tieMap } from "../maptie.svelte.ts";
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
  interface Props {
    head: { title: string; description: string; path: string };
    name: string;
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
    above?: Snippet;
    beside: Snippet;
    below?: Snippet;
  }
  /** The scene of a place, its map with what the page lists, and the parts around it. */
  const {
    head,
    name,
    picture,
    marked,
    first,
    others = [],
    centre,
    names,
    worldMap,
    insides = [],
    above,
    beside,
    below,
  }: Props = $props();

  tieMap({ rows: () => [...marked, ...others] });
  const hasMap = $derived(Boolean(worldMap ?? insides[0]));
</script>

<Head title={head.title} description={head.description} path={head.path} />
<Scene {picture} position="50% {50 + 100 * (picture?.sky ?? 0)}%" alt={name}>
  <Title {name} />
</Scene>

{#snippet placeMap()}
  <div class="column">
    <div class="map">
      <PlaceMap rows={marked} {first} {centre} {name} {names} {worldMap} {insides} />
    </div>
  </div>
{/snippet}

<Page {above} map={hasMap ? placeMap : undefined} isMapMain label="Map of {name}" {below}>
  {@render beside()}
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
