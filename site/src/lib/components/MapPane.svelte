<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { height, width, type Area } from "#lib/map/area.ts";
  import { placeLabels, type Box } from "#lib/map/labels.ts";
  import type { LiveMap } from "#lib/map/leaflet.ts";
  import type { Line, Pin, Place, Side } from "#lib/map/pins.ts";
  import PinMark from "./PinMark.svelte";

  interface Props {
    /** What the map shows, for readers who can't see it. */
    label: string;
    image: { src: string; srcset: string };
    imageArea: Area;
    /** The part that fills the pane at first. */
    view: Area;
    pins: Pin[];
    places: Place[];
    /** Ways that are hard to find. */
    lines: Line[];
    /** The pin that the reader is reading about. The map moves closer to it. */
    active?: string | undefined;
  }
  const { label, image, imageArea, view, pins, places, lines, active }: Props = $props();

  const left = (x: number) => ((x - imageArea.west) / width(imageArea)) * 100;
  const top = (y: number) => ((imageArea.north - y) / height(imageArea)) * 100;

  let still: HTMLElement;
  let container: HTMLElement;
  let live = $state<LiveMap>();
  let limits = $state({ canZoomIn: true, canZoomOut: true });
  let hint = $state(false);
  /** Where each name stands on the live map. The still map uses the sides from the data. */
  let sides = $state<Map<string, Side>>();
  let hiddenPlaces = $state<string[]>([]);
  let controls = $state<HTMLElement>();

  /** Gives every name in sight a place where it covers nothing, the one being read about first. */
  function arrange(
    at: (spot: { x: number; y: number }) => { x: number; y: number },
    rest: boolean,
  ) {
    const pane = container.getBoundingClientRect();
    // The map fades out over the first 4 rem at the left.
    const within = { left: 48, top: 4, right: pane.width - 4, bottom: pane.height - 4 };
    const pinOf = new Map(
      [...container.querySelectorAll<HTMLElement>(".pin")].map((pin) => [pin.dataset.name, pin]),
    );
    const taken: Box[] = [];
    if (controls) {
      const box = controls.getBoundingClientRect();
      const [left, top] = [box.left - pane.left, box.top - pane.top];
      taken.push({ left, top, right: left + box.width, bottom: top + box.height });
    }
    const outside: string[] = [];
    for (const place of container.querySelectorAll<HTMLElement>(".place")) {
      const spot = places.find(({ name }) => name === place.textContent);
      if (!spot) continue;
      const { x, y } = at(spot);
      const [w, h] = [place.offsetWidth / 2, place.offsetHeight / 2];
      const box = { left: x - w, right: x + w, top: y - h, bottom: y + h };
      // A name that the edge would cut off is left out.
      if (
        box.left < 0 ||
        box.right > within.right ||
        box.top < within.top ||
        box.bottom > within.bottom
      )
        outside.push(spot.name);
      else taken.push(box);
    }
    const labels = pins.map((pin) => {
      const name = pinOf.get(pin.id)?.lastElementChild as HTMLElement;
      const now = sides?.get(pin.id);
      // While the map moves, a name keeps its side if it can, so that it doesn't jump.
      const order: Side[] = [pin.side, "right", "left", "below", "above"];
      if (now && !rest) order.unshift(now);
      return {
        id: pin.id,
        ...at(pin),
        width: name.offsetWidth,
        height: name.offsetHeight,
        sides: order,
      };
    });
    labels.sort((a, b) => Number(b.id === active) - Number(a.id === active));
    // The outline around a mark is 3 pixels wide.
    const mark = pinOf.get(pins[0]?.id)?.firstElementChild as HTMLElement | undefined;
    const radius = (mark?.offsetWidth ?? 0) / 2 + 3;
    sides = placeLabels(labels, radius, taken, within);
    if (outside.join() !== hiddenPlaces.join()) hiddenPlaces = outside;
  }
  let where: Parameters<typeof arrange>[0] | undefined;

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
        image: still.querySelector("img")?.currentSrc ?? image.src,
        lines: lines.map(({ tone, points }) => ({
          points,
          colour: getComputedStyle(container).getPropertyValue(`--tone-${tone}`).trim(),
        })),
        imageArea,
        view,
        markers: spots.map((spot) => ({
          id: spot.dataset.pin ?? "",
          x: Number(spot.dataset.x),
          y: Number(spot.dataset.y),
          element: spot.firstElementChild as HTMLElement,
          close: pins.find(({ id }) => id === spot.dataset.pin)?.close,
        })),
        onZoom: (next) => (limits = next),
        onMove: (at, rest) => {
          where = at;
          arrange(at, rest);
        },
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
    if (where) untrack(() => arrange(where!, true));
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
      <img
        src={image.src}
        srcset={image.srcset}
        sizes="(max-width: 56.2475rem) 200vw, 1600px"
        alt=""
      />
      <svg
        class="lines"
        viewBox="{imageArea.west} {-imageArea.north} {width(imageArea)} {height(imageArea)}"
        aria-hidden="true"
      >
        {#each lines as line (line.id)}
          {@const points = line.points.map(([x, y]) => `${x},${-y}`).join(" ")}
          <polyline {points} class="casing" />
          <polyline {points} style:stroke="var(--tone-{line.tone})" />
        {/each}
      </svg>
      {#each places as place (place.name)}
        <span
          class="spot"
          data-x={place.x}
          data-y={place.y}
          style:left="{left(place.x)}%"
          style:top="{top(place.y)}%"
        >
          <span class="place" class:outside={hiddenPlaces.includes(place.name)}>{place.name}</span>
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
            class="pin {(sides ? sides.get(pin.id) : pin.side) ?? 'nameless'}"
            class:active={pin.id === active}
            data-name={pin.id}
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
    <div class="controls" bind:this={controls}>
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

  /* The light that lies on the place the reader reads about. Leaflet moves it with the map. */
  .live :global(.map-light) {
    width: 0;
    height: 0;
    pointer-events: none;
  }
  .live :global(.map-light i) {
    position: absolute;
    inset: -160rem;
    background: radial-gradient(circle, #0000 4.5rem, rgb(24 7 10 / 58%) 13rem);
    opacity: 0;
    transition: opacity 0.5s;
  }
  .live :global(.map-light.shown i) {
    opacity: 1;
  }

  .place {
    position: absolute;
    transform: translate(-50%, -50%);
    color: var(--ink);
    font: 700 1.5rem/1 var(--display);
    white-space: nowrap;
    paint-order: stroke fill;
    -webkit-text-stroke: 5px var(--ground-deep);
    text-shadow:
      0 0 0.4em var(--ground-deep),
      0 0 0.8em var(--ground-deep);
    pointer-events: none;
  }
  .outside {
    visibility: hidden;
  }
  .pin {
    position: absolute;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    color: var(--ink);
    text-decoration: none;
    pointer-events: auto;
    transition: scale 0.2s;
  }
  .pin::before {
    content: "";
    position: absolute;
    inset: calc(-1 * var(--outline, 3px));
    border-radius: 50%;
    background: var(--ground-deep);
    box-shadow: inset 0 0 0 2px var(--ink);
    transition: box-shadow 0.2s;
  }
  .pin > :global(:first-child) {
    position: relative;
    z-index: 1;
  }
  .pin:hover,
  .pin.active {
    z-index: 1;
  }
  .pin:hover::before,
  .pin.active::before {
    box-shadow:
      inset 0 0 0 3px var(--beam),
      0 0 1.25rem 0.25rem rgb(212 242 92 / 55%);
  }
  .pin:focus-visible {
    outline-offset: 6px;
    border-radius: 50%;
  }
  /* labels.ts knows the gap of 4 pixels between the outline and the name. */
  .name {
    --away: calc(100% + 3px + 4px);
    position: absolute;
    padding: 0.05rem 0.45rem 0.15rem;
    background: rgb(24 7 10 / 84%);
    clip-path: polygon(0 2px, 100% 0, calc(100% - 2px) 100%, 2px calc(100% - 1px));
    font-size: 1rem;
    font-weight: 800;
    line-height: 1.2;
    white-space: nowrap;
    transition:
      background 0.2s,
      color 0.2s;
  }
  .pin:hover .name,
  .pin.active .name {
    background: var(--beam);
    color: var(--ink-dark);
  }
  .right .name {
    top: 50%;
    left: var(--away);
    translate: 0 -50%;
  }
  .left .name {
    top: 50%;
    right: var(--away);
    translate: 0 -50%;
  }
  .above .name {
    bottom: var(--away);
    left: 50%;
    translate: -50% 0;
  }
  .below .name {
    top: var(--away);
    left: 50%;
    translate: -50% 0;
  }
  /* No side is free. The name comes back when the reader points at the mark or tabs to it. */
  .nameless .name {
    top: 50%;
    left: var(--away);
    translate: 0 -50%;
    opacity: 0;
  }
  .nameless:is(:hover, :focus-visible) .name {
    opacity: 1;
  }
  @container (max-width: 30rem) {
    /* Two pins stand close together. Smaller circles keep both easy to hit. */
    .pin {
      --pin-size: 1.25rem;
      --outline: 2px;
    }
    .name {
      clip-path: inset(50%);
      width: 1px;
      padding: 0;
      height: 1px;
      overflow: hidden;
    }
    .place {
      font-size: 1.375rem;
    }
  }

  /* The quest leaves this corner empty, so the buttons cover no pin. */
  .controls {
    position: absolute;
    top: 1rem;
    right: 1rem;
    z-index: 1;
    display: grid;
    gap: 2px;
  }
  button {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    background: var(--panel-raised);
    clip-path: polygon(2px 3px, 100% 0, calc(100% - 2px) calc(100% - 2px), 0 100%);
    color: var(--ink);
    cursor: pointer;
  }
  button:hover:not(:disabled) {
    background: var(--beam);
    color: var(--ink-dark);
  }
  button:disabled {
    background: var(--panel);
    color: var(--line-control);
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
  .lines {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    fill: none;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .lines polyline {
    vector-effect: non-scaling-stroke;
    stroke-dasharray: 1 7;
  }
  .lines .casing {
    stroke: var(--ground-deep);
    stroke-width: 7;
    stroke-dasharray: none;
  }
  .hint {
    position: absolute;
    inset: auto 0 1.25rem;
    z-index: 1;
    width: fit-content;
    max-width: calc(100% - 2rem);
    margin: auto;
    padding: 0.45rem 1.1rem 0.5rem;
    background: var(--ground-deep);
    clip-path: var(--chipped);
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
