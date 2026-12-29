<script lang="ts">
  import { onMount } from "svelte";
  import type { GroundName } from "#lib/map/place.ts";
  import { toMap } from "./mapover.ts";
  import PlaceMap from "./PlaceMap.svelte";
  import type { StillGround } from "#lib/map/still.ts";
  import type { InsideMap, Row } from "./rows.ts";

  interface Props {
    name: string;
    rows: readonly Row[];
    names: GroundName[];
    insides: readonly InsideMap[];
    worldMap: string;
    legend?: string | undefined;
    /** What the circles around the marks mean. */
    circles?: string | undefined;
    still?: StillGround | undefined;
    chosen: Row | undefined;
    /** Undefined for a press beside the marks. */
    onPick: (id: string | undefined) => void;
    /** Whether scripts run, so that buttons for the map do something. */
    ready: boolean;
    /** Whether the browser can't draw the map. */
    isLost?: boolean;
  }
  let {
    name,
    rows,
    names,
    insides,
    worldMap,
    legend,
    circles,
    still,
    chosen,
    onPick,
    ready = $bindable(),
    isLost = $bindable(false),
  }: Props = $props();

  let map = $state<PlaceMap>();
  onMount(() => (ready = true));

  /** Moves to the spots of a row, and brings the map into view. */
  export async function go(row: Row) {
    await toMap();
    map?.go(row);
  }
</script>

<PlaceMap
  bind:this={map}
  {rows}
  {name}
  centre={undefined}
  {chosen}
  {names}
  {insides}
  {worldMap}
  {legend}
  {circles}
  {still}
  {onPick}
  bind:isLost
/>
