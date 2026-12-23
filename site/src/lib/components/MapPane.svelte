<script lang="ts">
  import { onMount } from "svelte";
  import { height, width, type Area } from "#lib/map/area.ts";
  import type { LiveMap } from "#lib/map/leaflet.ts";
  import type { Pin, Place } from "#lib/map/pins.ts";
  import PinMark from "./PinMark.svelte";

  interface Props {
    /** What the map shows, for readers who can't see it. */
    label: string;
    image: string;
    imageArea: Area;
    /** The part that fills the pane at first. */
    view: Area;
    pins: Pin[];
    places: Place[];
    /** The pin that the reader is reading about. The map moves closer to it. */
    active?: string | undefined;
  }
  const { label, image, imageArea, view, pins, places, active }: Props = $props();

  const left = (x: number) => ((x - imageArea.west) / width(imageArea)) * 100;
  const top = (y: number) => ((imageArea.north - y) / height(imageArea)) * 100;

  let still: HTMLElement;
  let container: HTMLElement;
  let live = $state<LiveMap>();
  let limits = $state({ canZoomIn: true, canZoomOut: true });
  let hint = $state(false);

  onMount(() => {
    let gone = false;
    let hinted = false;
    const showHint = () => {
      if (hinted) return;
      hinted = hint = true;
      setTimeout(() => (hint = false), 2200);
    };
    const seen = new IntersectionObserver(async (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      const { mountMap } = await import("#lib/map/leaflet.ts");
      if (gone) return;
      const spots = [...still.querySelectorAll<HTMLElement>("[data-x]")];
      live = mountMap({
        container,
        image,
        imageArea,
        view,
        markers: spots.map((spot) => ({
          id: spot.dataset.pin ?? "",
          x: Number(spot.dataset.x),
          y: Number(spot.dataset.y),
          element: spot.firstElementChild as HTMLElement,
        })),
        onZoom: (next) => (limits = next),
        onPageScroll: showHint,
      });
    });
    seen.observe(container);
    return () => {
      gone = true;
      seen.disconnect();
      live?.destroy();
    };
  });

  let followed: string | undefined;
  $effect(() => {
    const target = active;
    if (!live || target === followed) return;
    followed = target;
    live.follow(target);
  });
</script>

<div class="pane" role="region" aria-label={label}>
  <div class="canvas">
    <div
      class="still"
      class:replaced={live}
      bind:this={still}
      style:--wide={width(imageArea) / width(view)}
      style:--tall={width(imageArea) / height(view)}
      style:--x="{-left((view.west + view.east) / 2)}%"
      style:--y="{-top((view.south + view.north) / 2)}%"
      style:aspect-ratio="{width(imageArea)} / {height(imageArea)}"
    >
      <img src={image} alt="" />
      {#each places as place (place.name)}
        <span
          class="spot"
          data-x={place.x}
          data-y={place.y}
          style:left="{left(place.x)}%"
          style:top="{top(place.y)}%"
        >
          <span class="place">{place.name}</span>
        </span>
      {/each}
      {#each pins as pin (pin.id)}
        <span
          class="spot"
          data-pin={pin.id}
          data-x={pin.x}
          data-y={pin.y}
          style:left="{left(pin.x)}%"
          style:top="{top(pin.y)}%"
        >
          <a
            class="pin {pin.side}"
            class:active={pin.id === active}
            href="#{pin.section}"
            draggable="false"
          >
            <PinMark label={pin.label} tone={pin.tone} />
            <span class="name">{pin.name}</span>
          </a>
        </span>
      {/each}
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      class="live"
      class:ready={live}
      bind:this={container}
      tabindex={live ? 0 : undefined}
      role="group"
      aria-label={live ? "Movable map. The arrow keys move it, plus and minus zoom." : undefined}
    ></div>
  </div>
  {#if live}
    <div class="controls">
      <button
        type="button"
        aria-label="Zoom in"
        disabled={!limits.canZoomIn}
        onclick={() => live?.zoomIn()}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
      </button>
      <button
        type="button"
        aria-label="Zoom out"
        disabled={!limits.canZoomOut}
        onclick={() => live?.zoomOut()}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg>
      </button>
      <button type="button" aria-label="Show the whole quest area" onclick={() => live?.reset()}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M4 8V4h4M12 4h4v4M16 12v4h-4M8 16H4v-4" />
        </svg>
      </button>
    </div>
    <p class="hint" class:shown={hint} aria-hidden="true">
      <span class="mouse">Hold Ctrl or Cmd and scroll to zoom</span>
      <span class="touch">Use two fingers to move the map</span>
    </p>
  {/if}
</div>

<style>
  .pane {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    width: 100%;
    height: 100%;
    container-type: size;
  }
  .canvas {
    position: absolute;
    inset: 0;
    /* Leaflet's layers stay below the buttons. */
    z-index: 0;
  }
  /* The still map and the live one start with the same scale, so nothing jumps between them. */
  .still {
    position: absolute;
    top: 50%;
    left: 50%;
    width: min(100cqw * var(--wide), 100cqh * var(--tall));
    transform: translate(var(--x), var(--y));
  }
  .still img {
    width: 100%;
    height: 100%;
    max-width: none;
  }
  /* Above text, the map fades out toward it as well. */
  @container (max-width: 33.99rem) {
    .canvas {
      mask-image: linear-gradient(to top, transparent, #000 3.5rem);
    }
  }
  /* Beside text, the map also fades out toward it. */
  @container (min-width: 34rem) {
    .canvas {
      mask-image: linear-gradient(to right, transparent, #000 4rem);
    }
  }
  .replaced {
    visibility: hidden;
  }
  .live {
    position: absolute;
    inset: 0;
    visibility: hidden;
  }
  .ready {
    visibility: visible;
    background: none;
    font: inherit;
  }
  .live:focus-visible {
    outline-offset: -4px;
  }
  .spot {
    position: absolute;
  }
  :global(.map-spot) {
    pointer-events: none;
  }

  .place {
    position: absolute;
    transform: translate(-50%, -50%);
    color: #fff;
    font-size: 1.375rem;
    font-style: italic;
    line-height: 1;
    white-space: nowrap;
    text-shadow:
      0 0 3px var(--ground-deep),
      0 0 8px var(--ground-deep),
      0 0 14px var(--ground-deep);
    pointer-events: none;
  }
  .pin {
    position: absolute;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    box-shadow:
      0 0 0 2px var(--ground-deep),
      0 0 0 4px #fff;
    color: #fff;
    text-decoration: none;
    pointer-events: auto;
  }
  .pin:hover,
  .pin.active {
    z-index: 1;
    box-shadow:
      0 0 0 2px var(--ground-deep),
      0 0 0 5px #fff,
      0 0 0 12px rgb(255 255 255 / 30%);
  }
  .pin:focus-visible {
    outline-offset: 6px;
    border-radius: 50%;
  }
  .name {
    position: absolute;
    padding: 0.1rem 0.45rem 0.15rem;
    border-radius: 4px;
    background: rgb(11 28 31 / 88%);
    font-size: 1rem;
    font-weight: 800;
    line-height: 1.2;
    white-space: nowrap;
  }
  .right .name {
    left: calc(100% + 0.5rem);
    top: 50%;
    transform: translateY(-50%);
  }
  .left .name {
    right: calc(100% + 0.5rem);
    top: 50%;
    transform: translateY(-50%);
  }
  .above .name {
    bottom: calc(100% + 0.5rem);
    left: 50%;
    transform: translateX(-50%);
  }
  .below .name {
    top: calc(100% + 0.5rem);
    left: 50%;
    transform: translateX(-50%);
  }
  @container (max-width: 30rem) {
    /* Two pins stand close together. Smaller circles keep both easy to hit. */
    .pin {
      --pin-size: 1.5rem;
    }
    .name {
      clip-path: inset(50%);
      width: 1px;
      height: 1px;
      overflow: hidden;
    }
    .place {
      font-size: 1.125rem;
    }
  }

  /* The quest leaves this corner empty, so the buttons cover no pin. */
  .controls {
    position: absolute;
    top: 1rem;
    right: 1rem;
    z-index: 1;
    display: grid;
    gap: 1px;
    overflow: hidden;
    border: 1px solid var(--line-control);
    border-radius: var(--radius);
    background: var(--line);
  }
  button {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    background: var(--panel);
    color: var(--ink);
    cursor: pointer;
  }
  button:hover:not(:disabled) {
    background: var(--panel-raised);
  }
  button:disabled {
    color: #6f9095;
    cursor: default;
  }
  button:focus-visible {
    outline-offset: -4px;
  }
  svg {
    width: 1.25rem;
    height: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
  }
  .hint {
    position: absolute;
    inset: auto 0 1.25rem;
    z-index: 1;
    width: fit-content;
    max-width: calc(100% - 2rem);
    margin: auto;
    padding: 0.35rem 0.9rem;
    border-radius: 99px;
    background: var(--ground-deep);
    opacity: 0;
    transition: opacity 0.2s;
    pointer-events: none;
  }
  .shown {
    opacity: 1;
  }
  .touch {
    display: none;
  }
  @media (pointer: coarse) {
    .mouse {
      display: none;
    }
    .touch {
      display: inline;
    }
  }
</style>
