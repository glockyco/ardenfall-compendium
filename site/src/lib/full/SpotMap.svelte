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
  import { mapTie } from "./maptie.svelte.ts";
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
  import { idOfLabel } from "./track.ts";

  interface Props {
    /** The world map with the same spots. */
    href: string;
    pins: (Numbered & Place)[];
    dots: (Dot & Place)[];
    /** The ways that are hard to find. */
    ways?: Path[];
    /** What the text names besides, such as whirlpools. All of them lie outside. */
    signs?: readonly Sign[];
    /** The interiors in which some of the pins lie. */
    insides?: readonly InsideMap[];
    names: GroundName[];
    /** Whether pins at one spot become one, whose label names all of them, such as `1, 3`. */
    isShared?: boolean;
    /** The ground without movement, for a browser that can't draw the map. */
    ground?: StillGround | undefined;
    /** The id of the row that says more about a pin. */
    idOf?: (label: string) => string;
    /** What a press on a pin does, where a page doesn't only go to its row. */
    onPick?: ((label: string) => void) | undefined;
  }
  /** The map with the numbers of a walkthrough, which `tieMap` ties to its steps. */
  const {
    href,
    pins,
    dots,
    ways = [],
    signs = [],
    insides = [],
    names,
    isShared = false,
    ground,
    idOf = idOfLabel,
    onPick,
  }: Props = $props();
  const tie = mapTie()!;
  /** Each label with the id of its row. Steps at one spot share a pin. */
  const labels = $derived(
    new Map(pins.flatMap(({ label }) => labelsOf(label)).map((label) => [idOf(label), label])),
  );
  const labelsFor = (ids: readonly string[]) => ids.flatMap((id) => labels.get(id) ?? []);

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
  const signsHere = $derived(inside ? [] : signs);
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
  tie.map = { go: ({ id }) => labelsFor([id]).forEach(go) };
  function go(label: string) {
    const pin = pins.find((each) => labelsOf(each.label).includes(label));
    if (!pin) return;
    if (pin.inside !== now) enter(pin.inside);
    const { x, y: z, height: y = 0 } = pin;
    lifted = liftedFor(inside && rangeOf(inside, { x, y, z }), lifted, floors);
    wanted = label;
  }

  /** The spot that the reader has chosen or that the text is about. */
  const marked = $derived(tie.chosen === undefined ? undefined : labels.get(tie.chosen));
  /** A pin of several steps leads to the next of them with each press. */
  function press(pin: string) {
    const own = labelsOf(pin);
    const label = own[(own.findIndex((each) => idOf(each) === tie.chosen) + 1) % own.length]!;
    if (onPick) return onPick(label);
    tie.pick(idOf(label));
    go(label);
  }

  /** Shows the map of the interior through which a text leads, without moving the map under the reader. */
  export function follow(label: string) {
    const pin = pins.find((each) => each.label === label);
    if (!pin) return;
    if (pin.inside !== now) enter(pin.inside);
    const { x, y: z, height: y = 0 } = pin;
    lifted = liftedFor(inside && rangeOf(inside, { x, y, z }), lifted, floors);
  }

  async function mount(ground: Ground) {
    const { mountSpots } = await import("#lib/map/spots.ts");
    const style = getComputedStyle(ground.container);
    const doors = kinds.filter(({ id }) => id === "ways");
    return mountSpots({
      ...ground,
      ...shown,
      names,
      onPick: press,
      onPoint: (pin) => tie.point(pin === undefined ? [] : labelsOf(pin).map(idOf)),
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
        map?.mark(marked);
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
  $effect(() => map?.mark(marked));
  $effect(() => map?.point(labelsFor(tie.pointed)));
</script>

{#snippet still()}
  {#if ground}<StillMap
      {ground}
      pins={once(outside(pins))}
      dots={outside(dots)}
      {ways}
      {signs}
      hrefOf={(label) => `#${idOf(labelsOf(label)[0]!)}`}
    />{/if}
{/snippet}

<div class="spots">
  <MapFrame
    {mount}
    bind:map
    bind:isLost={tie.isLost}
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
        {@const asked = /(?:quest|item)=[^&]+/.exec(href)?.[0]}
        <a href="/map?inside={inside.address}{asked ? `&${asked}` : ''}">Large map</a>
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
  .spots :global(.map-number.picked) {
    background: var(--beam);
  }
  .spots :global(.map-number:is(:hover, .pointed)) {
    box-shadow: 0 0 0 2px var(--ink);
    scale: 1.1;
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
