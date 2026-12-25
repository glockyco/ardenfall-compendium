<script lang="ts">
  import { onMount } from "svelte";
  import type { GroundName } from "#lib/map/place.ts";
  import PlaceMap from "./PlaceMap.svelte";
  import type { Row } from "./rows.ts";

  interface Props {
    name: string;
    rows: readonly Row[];
    names: GroundName[];
    worldMap: string;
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
    worldMap,
    chosen,
    onPick,
    ready = $bindable(),
    isLost = $bindable(false),
  }: Props = $props();

  let map = $state<PlaceMap>();
  onMount(() => (ready = true));

  /** Moves to the spots of a row, and brings the map into view. */
  export function go(row: Row) {
    map?.go(row);
    const pane = document.getElementById("map");
    const box = pane?.getBoundingClientRect();
    if (box && (box.bottom > innerHeight || box.top < 0)) pane?.scrollIntoView({ block: "center" });
  }
</script>

<PlaceMap
  bind:this={map}
  {rows}
  {name}
  centre={undefined}
  {chosen}
  {names}
  {worldMap}
  {onPick}
  bind:isLost
/>
