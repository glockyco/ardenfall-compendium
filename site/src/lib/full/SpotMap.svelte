<script lang="ts">
  import type { GroundName } from "#lib/map/place.ts";
  import type { Dot, Numbered, SpotMap } from "#lib/map/spots.ts";
  import MapFrame, { type Ground } from "./MapFrame.svelte";

  interface Props {
    /** The world map with the same spots. */
    href: string;
    pins: Numbered[];
    dots: Dot[];
    names: GroundName[];
    onPick: (number: number) => void;
    /** Whether the browser can't draw the map. */
    isLost?: boolean;
  }
  let { href, pins, dots, names, onPick, isLost = $bindable(false) }: Props = $props();

  let map = $state.raw<SpotMap>();

  /** What the reader has asked for before the map was there. */
  let wanted: number | undefined;
  export function go(number: number) {
    if (map) map.go(number);
    else wanted = number;
  }

  async function mount(ground: Ground) {
    const { mountSpots } = await import("#lib/map/spots.ts");
    return mountSpots({ ...ground, names, onPick });
  }
  $effect(() => {
    map?.show(pins, dots);
    if (map && wanted !== undefined) map.go(wanted);
    if (map) wanted = undefined;
  });
</script>

<div class="spots">
  <MapFrame {mount} bind:map bind:isLost whole="Show all numbers">
    {#snippet links()}<a {href}>Large map</a>{/snippet}
  </MapFrame>
</div>

<style>
  .spots {
    height: 100%;
  }
  .spots :global(.map-name) {
    position: absolute;
    top: 0;
    left: 0;
    color: var(--ink-soft);
    font: 700 0.9375rem/1 var(--display);
    white-space: nowrap;
    paint-order: stroke fill;
    -webkit-text-stroke: 4px var(--ground-deep);
  }
  .spots :global(.map-number) {
    position: absolute;
    top: 0;
    left: 0;
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 2px solid var(--ground-deep);
    border-radius: 50%;
    background: var(--ink);
    color: var(--ink-dark);
    font:
      800 1rem/1 "Alegreya Sans",
      sans-serif;
    cursor: pointer;
  }
  .spots :global(.map-number:is(:hover, .picked)) {
    background: var(--beam);
  }
  a {
    display: inline-block;
  }
</style>
