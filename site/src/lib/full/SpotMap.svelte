<script lang="ts" module>
  import type { RowSpot } from "./rows.ts";

  /** Where a pin or a dot lies. In an interior, its height says on which floor. */
  interface Place {
    x: number;
    y: number;
    height?: number;
    /** The address of the interior. */
    inside?: string | undefined;
    /** Whether it shows only there. Otherwise the world map has it at the way in. */
    isInsideOnly?: boolean;
  }
  export const markAt = ({ x, y, z, inside }: RowSpot): Place => ({ x, y: z, height: y, inside });
</script>

<script lang="ts">
  import type { GroundName } from "#lib/map/place.ts";
  import { joined, labelsOf } from "#lib/map/numbers.ts";
  import type { Dot, Numbered, Path, ShownSpots, Sign, SpotMap } from "#lib/map/spots.ts";
  import type { StillGround } from "#lib/map/still.ts";
  import Floors from "./Floors.svelte";
  import KindIcon from "./KindIcon.svelte";
  import MapFrame, { type Ground } from "./MapFrame.svelte";
  import { kinds } from "./marks.ts";
  import type { InsideMap } from "./rows.ts";
  import {
    drawnOf,
    firstScene,
    floorAt,
    legendOf,
    liftedFor,
    nextFloor,
    rangeOf,
    scenesOf,
  } from "./scenes.ts";
  import Scenes from "./Scenes.svelte";
  import StillMap from "./StillMap.svelte";

  interface Props {
    /** The world map with the same spots. */
    href: string;
    pins: (Numbered & Place)[];
    dots: (Dot & Place)[];
    /** The ways that are hard to find. */
    ways?: Path[];
    /** What the text names besides, such as whirlpools. One in an interior shows only there. */
    signs?: readonly (Sign & { inside?: string })[];
    /** The interiors in which some of the pins lie. */
    insides?: readonly InsideMap[];
    names: GroundName[];
    /** Whether pins at one spot become one, whose label names all of them, such as `1, 3`. */
    isShared?: boolean;
    /** The ground without movement, for a browser that can't draw the map. */
    ground?: StillGround | undefined;
    /** Where a pin leads there. */
    hrefOf?: (label: string) => string;
    onPick: (label: string) => void;
    /** Whether the browser can't draw the map. */
    isLost?: boolean;
  }
  let {
    href,
    pins,
    dots,
    ways = [],
    signs = [],
    insides = [],
    names,
    isShared = false,
    ground,
    hrefOf = (label) => `#step-${label}`,
    onPick,
    isLost = $bindable(false),
  }: Props = $props();

  let map = $state.raw<SpotMap>();
  // The reader decides which map shows from here on.
  // svelte-ignore state_referenced_locally
  let now = $state(firstScene(dots));
  const inside = $derived(insides.find(({ address }) => address === now));
  let lifted = $state(0);
  const floors = $derived(inside?.floors ?? [0]);
  let isUnloaded = $state(false);

  /** The spots as the world map shows them. One in an interior stands at each way in. */
  const outside = <T extends Place>(marks: readonly T[]): T[] =>
    marks.flatMap((mark) => {
      if (mark.inside === undefined) return [mark];
      if (mark.isInsideOnly) return [];
      const doors = insides.find(({ address }) => address === mark.inside)?.entrances ?? [];
      return doors.map(({ x, z }) => ({ ...mark, x, y: z, inside: undefined }));
    });
  const here = <T extends Place>(marks: readonly T[]): T[] =>
    now === undefined ? outside(marks) : marks.filter(({ inside }) => inside === now);
  /** One pin for each label, because an interior can have several ways in. */
  const once = (marks: readonly (Numbered & Place)[]) => {
    const own = [...Map.groupBy(marks, ({ label }) => label).values()].map(([first]) => first!);
    return isShared ? joined(own) : own;
  };
  const signsHere = $derived(signs.filter(({ inside }) => inside === now));
  /** The kinds of signs on a map, for the line below it. */
  const kindsOf = (all: readonly Sign[]) => kinds.filter(({ id }) => all.some(({ kind }) => kind === id)); // prettier-ignore
  const shown = $derived<ShownSpots>({
    inside: inside && drawnOf(inside),
    pins: once(here(pins)),
    dots: here(dots),
    ways: inside ? [] : ways,
    signs: signsHere,
    lifted,
  });
  const scenes = $derived(scenesOf(insides, pins));

  function enter(address: string | undefined) {
    lifted = 0;
    now = address;
  }
  /** What the reader has asked for before the map was there. */
  let wanted = $state<string>();
  export function go(label: string) {
    const pin = pins.find((each) => labelsOf(each.label).includes(label));
    if (!pin) return;
    if (pin.inside !== now) enter(pin.inside);
    const { x, y: z, height: y = 0 } = pin;
    lifted = liftedFor(inside && rangeOf(inside, { x, y, z }), lifted, floors);
    wanted = label;
  }

  let marked = $state<string>();
  /** Marks the spot that the text is about, without moving the map under the reader. */
  export function mark(label: string) {
    marked = label;
  }

  /** The same for a text that leads through an interior, whose map then appears beside it. */
  export function follow(label: string) {
    const pin = pins.find((each) => each.label === label);
    if (!pin) return;
    if (pin.inside !== now) enter(pin.inside);
    const { x, y: z, height: y = 0 } = pin;
    lifted = liftedFor(inside && rangeOf(inside, { x, y, z }), lifted, floors);
    mark(label);
  }

  async function mount(ground: Ground) {
    const { mountSpots } = await import("#lib/map/spots.ts");
    const style = getComputedStyle(ground.container);
    const doors = kinds.filter(({ id }) => id === "ways");
    return mountSpots({
      ...ground,
      ...shown,
      names,
      onPick,
      onStack: () => (lifted = nextFloor(lifted, floors)),
      looks: [...doors, ...kindsOf(signs)].map(({ id, title, tone, drawing }) => ({
        id,
        title,
        drawing,
        colour: style.getPropertyValue(tone).trim(),
      })),
    });
  }
  /** What the map showed last, for when the next one doesn't load. */
  let last: string | undefined;
  $effect(() => {
    if (!map) return;
    const [next, label] = [now, wanted];
    map.show(shown).then(
      () => {
        [last, isUnloaded] = [next, false];
        // The pins are new now, and none of them is marked.
        if (marked !== undefined) map?.mark(marked);
        if (label === undefined) return;
        map?.go(label);
        wanted = undefined;
      },
      (error: unknown) => {
        console.error(error);
        isUnloaded = true;
        now = last;
      },
    );
  });
  $effect(() => {
    if (marked !== undefined) map?.mark(marked);
  });
</script>

{#snippet still()}
  {#if ground}<StillMap
      {ground}
      pins={once(outside(pins))}
      dots={outside(dots)}
      {ways}
      signs={signs.filter(({ inside }) => !inside)}
      {hrefOf}
    />{/if}
{/snippet}

<div class="spots">
  <MapFrame
    {mount}
    bind:map
    bind:isLost
    whole={inside ? `Show all of ${inside.name}` : "Show all numbers"}
    still={ground && still}
  >
    {#snippet above()}
      {#if insides.length > 0}<Scenes {scenes} {now} onChoose={enter} />{/if}
    {/snippet}
    {#if floors.length > 1}
      <Floors
        count={floors.length}
        floor={floorAt(lifted, floors)}
        onChoose={(at) => (lifted = floors[at]!)}
      />
    {/if}
    {#if isUnloaded}<p class="unloaded" role="status">This map didn't load.</p>{/if}
    {#snippet links()}
      {#each kindsOf(signsHere) as { id, title } (id)}
        <span class="key"><KindIcon {id} />{title}</span>
      {/each}
      {#if inside}
        {@const legend = legendOf(inside.floors.length, inside.shapes.endsWith("/all.json"))}
        {#if legend}<p>{legend}</p>{/if}
        <a href="/map?inside={inside.address}">Large map</a>
        <a href="/places/{inside.address}">{inside.name}</a>
      {:else}<a {href}>Large map</a>{/if}
    {/snippet}
  </MapFrame>
</div>

<style>
  p {
    margin: 0;
  }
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
    min-width: 1.75rem;
    height: 1.75rem;
    padding: 0 var(--space-1);
    border: 2px solid var(--ground-deep);
    border-radius: 1rem;
    white-space: nowrap;
    background: var(--tone, var(--ink));
    color: var(--ink-dark);
    font:
      800 1rem/1 "Alegreya Sans",
      sans-serif;
    cursor: pointer;
  }
  .spots :global(.map-number:is(:hover, .picked)) {
    background: var(--beam);
  }
  .key {
    margin-right: var(--space-3);
    white-space: nowrap;
  }
  .key > :global(svg) {
    margin-right: var(--space-1);
    vertical-align: -0.45rem;
  }
  a {
    display: inline-block;
  }
  a + a {
    margin-left: var(--space-3);
  }
  .unloaded {
    position: absolute;
    bottom: 0;
    left: 0;
    z-index: 2;
    padding: 0.125rem var(--space-2) var(--space-0);
    background: var(--ground-deep);
  }
</style>
