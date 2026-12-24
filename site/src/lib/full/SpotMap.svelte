<script lang="ts">
  import { onMount } from "svelte";
  import MapControls from "#lib/components/MapControls.svelte";
  import { mapImage } from "#lib/map/area.ts";
  import type { Dot, Numbered, SpotMap } from "#lib/map/spots.ts";
  import { picture } from "#lib/pictures.ts";

  interface Props {
    pins: Numbered[];
    dots: Dot[];
    names: { name: string; x: number; y: number }[];
    onPick: (number: number) => void;
  }
  const { pins, dots, names, onPick }: Props = $props();
  const image = picture("map");

  let container = $state<HTMLElement>()!;
  let map = $state.raw<SpotMap>();
  let limits = $state({ canZoomIn: true, canZoomOut: true });
  let hint = $state(false);
  /** The browser can't draw the map. The table names every place. */
  let lost = $state(false);

  const outside = $derived(
    [...pins, ...dots].some(
      ({ x, y }) =>
        x < mapImage.west || x > mapImage.east || y < mapImage.south || y > mapImage.north,
    ),
  );

  export function go(number: number) {
    map?.go(number);
  }

  onMount(() => {
    let gone = false;
    const seen = new IntersectionObserver(
      async (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen.disconnect();
        const { mountSpots } = await import("#lib/map/spots.ts");
        if (gone) return;
        const giveUp = (reason?: unknown) => {
          console.warn("The map can't be drawn here.", reason);
          map?.destroy();
          map = undefined;
          lost = true;
        };
        const made = await mountSpots({
          container,
          image: image.src,
          names,
          onPick,
          onZoom: (next) => (limits = next),
          onVain() {
            if (hint) return;
            hint = true;
            setTimeout(() => (hint = false), 2200);
          },
          onLost: giveUp,
        }).catch(giveUp);
        if (gone) made?.destroy();
        else map = made ?? undefined;
      },
      { rootMargin: "300px" },
    );
    seen.observe(container);
    return () => {
      gone = true;
      seen.disconnect();
      map?.destroy();
    };
  });
  $effect(() => map?.show(pins, dots));
</script>

{#if !lost}<figure>
    <div class="frame" role="region" aria-label="Map">
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        class="live"
        bind:this={container}
        tabindex="0"
        role="group"
        aria-label="Movable map. The arrow keys move it, plus and minus zoom."
      ></div>
      {#if map}<MapControls {map} {limits} {hint} whole="Show all numbers" />{/if}
    </div>
    <figcaption>
      <span class="key certain">guaranteed</span>
      <span class="key">for sale or by chance</span>
      {#if outside}<p>One square: 100 m</p>{/if}
    </figcaption>
  </figure>{/if}

<style>
  figure {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .frame {
    position: relative;
    isolation: isolate;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: var(--ground-deep);
  }
  .live {
    position: absolute;
    inset: 0;
    z-index: 0;
    cursor: grab;
    user-select: none;
  }
  .live:global(.dragging),
  .live:global(.dragging) :global(*) {
    cursor: grabbing;
  }
  .live :global(.ground) {
    position: absolute;
    inset: 0;
  }
  .live:focus-visible {
    outline-offset: -4px;
  }
  .live :global(.map-name) {
    position: absolute;
    top: 0;
    left: 0;
    color: var(--ink-soft);
    font: 700 1.125rem/1 var(--display);
    white-space: nowrap;
    paint-order: stroke fill;
    -webkit-text-stroke: 5px var(--ground-deep);
  }
  .live :global(.map-number) {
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
  .live :global(.map-number:is(:hover, .picked)) {
    background: var(--beam);
  }
  figcaption {
    padding-top: 0.5rem;
    color: var(--ink-soft);
    font-size: 1rem;
    line-height: 1.35;
  }
  .key {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin-right: 1rem;
  }
  .key::before {
    content: "";
    width: 0.625rem;
    height: 0.625rem;
    border-radius: 50%;
    background: var(--ink-soft);
  }
  .certain::before {
    background: var(--tone-blossom);
  }
</style>
