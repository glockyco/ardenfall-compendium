<script lang="ts">
  import { height, width, type Area } from "#lib/map/area.ts";
  import type { Dot, Numbered, Path } from "#lib/map/spots.ts";
  import { spread } from "#lib/map/spread.ts";
  import { STILL_WIDTH, type StillGround } from "#lib/map/still.ts";

  interface Props {
    ground: StillGround;
    pins: readonly Numbered[];
    dots: readonly Dot[];
    ways: readonly Path[];
    /** Where a pin leads. */
    hrefOf: (label: string) => string;
  }
  const { ground, pins, dots, ways, hrefOf }: Props = $props();

  const { area, tiles } = $derived(ground);
  /** Shares of the width and the height, so that everything keeps its place at every size. */
  const right = (x: number) => ((x - area.west) / width(area)) * 100;
  const down = (y: number) => ((area.north - y) / height(area)) * 100;
  const boxOf = (part: Area) =>
    `left:${right(part.west)}%;top:${down(part.north)}%;width:${(width(part) / width(area)) * 100}%;height:${(height(part) / height(area)) * 100}%`;

  /** A pin is 28 pixels wide. On a larger map they only lie further apart. */
  const placed = $derived(
    spread(
      pins.map(({ x, y }) => ({ x: right(x), y: down(y) })),
      (31 / STILL_WIDTH) * 100,
    ),
  );
</script>

<!-- The names of the steps stand in the text, and each pin leads there. -->
<div class="still">
  <div class="ground">
    {#each tiles as tile (tile.src)}
      <img src={tile.src} style={boxOf(tile.area)} alt="" loading="lazy" />
    {/each}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {#each ways as { points, tone }, index (index)}
        {@const line = points.map(([x, y]) => `${right(x)},${down(y)}`).join(" ")}
        <polyline class="casing" points={line} />
        <polyline class="way" points={line} style:stroke="var({tone})" />
      {/each}
      {#each pins as { label, x, y }, index (label)}
        <line x1={right(x)} y1={down(y)} x2={placed[index]!.x} y2={placed[index]!.y} />
      {/each}
    </svg>
    {#each dots as { x, y, tone }, index (index)}
      <span
        class="dot"
        style:left="{right(x)}%"
        style:top="{down(y)}%"
        style:--tone={tone && `var(${tone})`}
      ></span>
    {/each}
    {#each pins as { label, name, tone }, index (label)}
      <a
        href={hrefOf(label)}
        aria-label="{label}: {name}"
        style:left="{placed[index]!.x}%"
        style:top="{placed[index]!.y}%"
        style:--tone={tone && `var(${tone})`}
      >
        {label}
      </a>
    {/each}
  </div>
</div>

<style>
  .still {
    position: absolute;
    inset: 0;
    container-type: size;
    display: grid;
    place-items: center;
    overflow: hidden;
    background: var(--ground-deep);
  }
  .ground {
    position: relative;
    width: min(100cqw, 100cqh);
    aspect-ratio: 1;
  }
  img,
  svg {
    position: absolute;
  }
  img {
    max-width: none;
  }
  svg {
    inset: 0;
    width: 100%;
    height: 100%;
    fill: none;
    stroke: var(--ink);
    stroke-width: 2;
  }
  svg > * {
    vector-effect: non-scaling-stroke;
  }
  .casing {
    stroke: var(--ground-deep);
    stroke-width: 7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .way {
    stroke-width: 3.5;
    stroke-dasharray: 0 8;
    stroke-linecap: round;
  }
  .dot,
  a {
    position: absolute;
    border: 2px solid var(--ground-deep);
    border-radius: 50%;
    translate: -50% -50%;
  }
  .dot {
    width: 0.875rem;
    height: 0.875rem;
    background: var(--tone, var(--tone-blossom));
  }
  a {
    display: grid;
    place-items: center;
    min-width: 1.75rem;
    height: 1.75rem;
    padding: 0 0.35rem;
    border-radius: 1rem;
    white-space: nowrap;
    background: var(--tone, var(--ink));
    color: var(--ink-dark);
    font:
      800 1rem/1 "Alegreya Sans",
      sans-serif;
    text-decoration: none;
  }
  a:hover {
    background: var(--beam);
  }
</style>
