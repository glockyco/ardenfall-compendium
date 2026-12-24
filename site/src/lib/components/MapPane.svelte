<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { height, width, type Area } from "#lib/map/area.ts";
  import { meet, placeLabels, visibilityAt, type Box } from "#lib/map/labels.ts";
  import type { Line, Pin, Place, Side } from "#lib/map/pins.ts";
  import type { QuestMap } from "#lib/map/quest.ts";
  import type { Moment } from "#lib/map/stage.ts";
  import MapControls from "./MapControls.svelte";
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
  let live = $state.raw<QuestMap>();
  let limits = $state({ canZoomIn: true, canZoomOut: true });
  let hint = $state(false);
  /** Where each name stands on the live map. The still map uses the sides from the data. */
  let sides = $state<Map<string, Side>>();
  /** The last side of each name, where a name fades that has no room any longer. */
  let facing = $state.raw(new Map<string, Side>());
  let hiddenPlaces = $state<string[]>([]);
  let controls = $state<HTMLElement>();
  let said = $state<HTMLElement>();

  /** The last moment that the map drew. */
  let last: Moment | undefined;
  /** Puts every pin and name in its place and gives each name in sight a side where it covers nothing. */
  function arrange(moment: Moment) {
    last = moment;
    const { at, size, still: rest } = moment;
    const pixel = devicePixelRatio;
    // The outline around a mark is 3 pixels wide.
    const mark = still.querySelector<HTMLElement>(".pin > :first-child");
    const radius = (mark?.offsetWidth ?? 0) / 2 + 3;
    for (const spot of still.querySelectorAll<HTMLElement>("[data-x]")) {
      const { x, y } = at({ x: Number(spot.dataset.x), y: Number(spot.dataset.y) });
      // Letters are sharp on whole pixels. On the way they follow the picture exactly.
      const whole = (value: number) => (rest ? Math.round(value * pixel) / pixel : value);
      spot.style.transform = `translate(${whole(x)}px, ${whole(y)}px)`;
      if (!spot.dataset.pin) continue;
      const shown = visibilityAt({ x, y }, radius, size);
      spot.style.opacity = `${shown}`;
      spot.style.pointerEvents = shown < 0.5 ? "none" : "";
    }
    // The map fades out over the first 4 rem at the left.
    const within = { left: 48, top: 4, right: size.width - 4, bottom: size.height - 4 };
    const pinOf = new Map(
      [...container.querySelectorAll<HTMLElement>(".pin")].map((pin) => [pin.dataset.name, pin]),
    );
    const taken: Box[] = [];
    for (const part of [controls, said]) {
      if (!part) continue;
      const { offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight } = part;
      taken.push({ left, top, right: left + offsetWidth, bottom: top + offsetHeight });
    }
    const above = [...taken];
    const outside: string[] = [];
    for (const place of container.querySelectorAll<HTMLElement>(".place")) {
      const spot = places.find(({ name }) => name === place.textContent);
      if (!spot) continue;
      const { x, y } = at(spot);
      const [w, h] = [place.offsetWidth / 2, place.offsetHeight / 2];
      const box = { left: x - w, right: x + w, top: y - h, bottom: y + h };
      // A name that the edge would cut off or the hint would cover is left out.
      if (
        box.left < 0 ||
        box.right > within.right ||
        box.top < within.top ||
        box.bottom > within.bottom ||
        above.some((other) => meet(box, other))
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
    sides = placeLabels(labels, radius, taken, within);
    facing = new Map([...facing, ...sides]);
    if (outside.join() !== hiddenPlaces.join()) hiddenPlaces = outside;
  }

  /** Resolves when the page has stood still for a moment. */
  function rested() {
    return new Promise<void>((done) => {
      let waiting = 0;
      const wait = () => {
        clearTimeout(waiting);
        waiting = window.setTimeout(() => {
          removeEventListener("scroll", wait);
          done();
        }, 200);
      };
      addEventListener("scroll", wait, { passive: true });
      wait();
    });
  }

  onMount(() => {
    let gone = false;
    let hinted = false;
    const showHint = () => {
      if (hinted) return;
      hinted = hint = true;
      setTimeout(() => (hint = false), 2200);
    };
    const seen = new IntersectionObserver(
      async (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen.disconnect();
        const { mountQuest } = await import("#lib/map/quest.ts");
        // Setting up the movable map takes several frames, so the scroll toward it ends first.
        await rested();
        if (gone) return;
        /** Without WebGL, the still map stays or comes back. */
        const giveUp = (reason?: unknown) => {
          console.warn("The map can't move here.", reason);
          live?.destroy();
          live = sides = undefined;
          hiddenPlaces = [];
          for (const spot of still.querySelectorAll<HTMLElement>("[data-x]"))
            Object.assign(spot.style, { transform: "", opacity: "", pointerEvents: "" });
        };
        const made = await mountQuest({
          container,
          image: still.querySelector("img")?.currentSrc || image.src,
          imageArea,
          view,
          lines,
          pins,
          onZoom: (next) => (limits = next),
          onMove: arrange,
          onVain: showHint,
          onLost: giveUp,
        }).catch(giveUp);
        if (gone) made?.destroy();
        else live = made ?? undefined;
      },
      { rootMargin: "600px" },
    );
    seen.observe(container);
    return () => {
      gone = true;
      seen.disconnect();
      live?.destroy();
    };
  });

  $effect(() => {
    void said;
    untrack(() => last && arrange({ ...last, still: true }));
  });

  let followed: string | undefined;
  $effect(() => {
    const target = active;
    if (!live || target === followed) return;
    followed = target;
    if (last) untrack(() => arrange({ ...last!, still: true }));
    live.follow(target);
  });
</script>

<div class="pane" role="region" aria-label={label}>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    class="canvas"
    class:live
    bind:this={container}
    tabindex={live ? 0 : undefined}
    role="group"
    aria-label={live ? "Movable map. The arrow keys move it, plus and minus zoom." : undefined}
  >
    <div
      class="still"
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
          style:--left="{left(place.x)}%"
          style:--top="{top(place.y)}%"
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
          style:--left="{left(pin.x)}%"
          style:--top="{top(pin.y)}%"
        >
          <a
            class="pin {(sides && facing.get(pin.id)) ?? pin.side}"
            class:nameless={sides && !sides.has(pin.id)}
            class:active={pin.id === active}
            data-name={pin.id}
            href="#{pin.section}"
            draggable="false"
            onfocus={(event) => {
              if (event.currentTarget.matches(":focus-visible")) live?.reveal(pin);
            }}
          >
            <PinMark label={pin.label} tone={pin.tone} />
            <span class="name">{pin.name}</span>
          </a>
        </span>
      {/each}
    </div>
  </div>
  {#if live}
    <MapControls
      bind:element={controls}
      bind:said
      map={live}
      {limits}
      whole="Show the whole quest area"
      {hint}
    />
  {/if}
</div>

<style>
  .pane {
    position: relative;
    isolation: isolate;
    /* Unlike a hidden overflow, it can't be scrolled, for example to a focused pin outside. */
    overflow: clip;
    width: 100%;
    height: 100%;
    container-type: size;
  }
  .canvas {
    position: absolute;
    inset: 0;
    z-index: 0;
  }
  .canvas > :global(.ground) {
    position: absolute;
    inset: 0;
    visibility: hidden;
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
  /* The canvas shows the picture and the lines now, and stage.ts moves the names and pins with it. */
  .live {
    cursor: grab;
    user-select: none;
  }
  .live:global(.dragging),
  .live:global(.dragging) .pin {
    cursor: grabbing;
  }
  .live > :global(.ground) {
    visibility: visible;
  }
  .live .still {
    inset: 0;
    width: auto;
    transform: none;
  }
  .live :is(img, .lines) {
    display: none;
  }
  .live:focus-visible {
    outline-offset: -4px;
  }
  .spot {
    position: absolute;
    top: var(--top);
    left: var(--left);
  }
  .live .spot {
    top: 0;
    left: 0;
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
    transition: opacity var(--quick);
    pointer-events: none;
  }
  .outside {
    opacity: 0;
  }
  .pin {
    position: absolute;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    color: var(--ink);
    text-decoration: none;
  }
  .pin::before {
    content: "";
    position: absolute;
    inset: calc(-1 * var(--outline, 3px));
    border-radius: 50%;
    background: var(--ground-deep);
    box-shadow: inset 0 0 0 2px var(--ink);
    transition: box-shadow var(--quick);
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
      background var(--quick),
      color var(--quick),
      opacity var(--quick);
  }
  .pin:hover .name,
  .pin.active .name {
    background: var(--beam);
    color: var(--ink-dark);
  }
  .right .name {
    animation: right var(--calm);
    top: 50%;
    left: var(--away);
    translate: 0 -50%;
  }
  .left .name {
    animation: left var(--calm);
    top: 50%;
    right: var(--away);
    translate: 0 -50%;
  }
  .above .name {
    animation: above var(--calm);
    bottom: var(--away);
    left: 50%;
    translate: -50% 0;
  }
  .below .name {
    animation: below var(--calm);
    top: var(--away);
    left: 50%;
    translate: -50% 0;
  }
  /* A name that changes its side fades in there. Each side needs a name of its own to start again. */
  @keyframes right {
    from {
      opacity: 0;
    }
  }
  @keyframes left {
    from {
      opacity: 0;
    }
  }
  @keyframes above {
    from {
      opacity: 0;
    }
  }
  @keyframes below {
    from {
      opacity: 0;
    }
  }
  /* No side is free. The name comes back when the reader points at the mark or tabs to it. */
  .nameless .name {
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
</style>
