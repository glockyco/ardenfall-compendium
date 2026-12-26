<script lang="ts">
  import type { Point } from "#lib/map/camera.ts";
  import type { GroundName, Inside, PlaceMap, PlaceMark } from "#lib/map/place.ts";
  import Floors from "./Floors.svelte";
  import MapFrame, { type Ground } from "./MapFrame.svelte";
  import { kinds } from "./marks.ts";

  /** What stands on the map: a row of the page, or a way out of an interior. */
  interface Shown {
    id: string;
    kind: string;
    name: string;
    /** What its marks are called, where that isn't the name of the row. */
    label?: string;
    unconfirmed?: string;
    spots: { x: number; z: number; floors?: readonly [number, number]; name?: string }[];
  }
  interface Props {
    /** The rows that the first view holds. Without them, it holds everything. */
    first?: readonly Shown[] | undefined;
    /** What the map shows from the start. The order of the kinds decides what lies on top. */
    rows: readonly Shown[];
    name: string;
    /** The middle of the place. A region and an interior have none. */
    centre: Point | undefined;
    /** The row that the reader has chosen. */
    chosen: Shown | undefined;
    names: GroundName[];
    /** What the button for the first view says. */
    whole?: string;
    /** The world map at this place. */
    worldMap: string | null;
    /** The ground of an interior, which shows instead of the world. */
    inside?: Inside | undefined;
    /** The large map of the interior. */
    insideMap?: string | null;
    onPick: (row: string | undefined) => void;
    /** Whether the browser can't draw the map. */
    isLost?: boolean;
  }
  let {
    rows,
    first,
    name,
    centre,
    chosen,
    names,
    whole = "Show the whole place",
    worldMap,
    inside,
    insideMap,
    onPick,
    isLost = $bindable(false),
  }: Props = $props();

  let map = $state.raw<PlaceMap>();
  let floor = $state(0);
  $effect(() => map?.stand(floor));
  let pointed = $state.raw<{ name: string; at: Point }>();

  const rank = ({ kind }: Shown) => kinds.findIndex(({ id }) => id === kind);
  const marksOf = (row: Shown): PlaceMark[] =>
    row.spots.map(({ x, z, floors, name }) => ({
      ...(floors ? { floors } : {}),
      row: row.id,
      name: name ?? row.label ?? row.name,
      kind: row.kind,
      unconfirmed: row.unconfirmed !== undefined,
      x,
      y: z,
    }));

  /** The place itself lies below what is there. */
  const own = $derived(
    centre ? [{ ...centre, row: "", name, kind: "places", unconfirmed: false }] : [],
  );
  const marks = $derived([...own, ...rows.toSorted((a, b) => rank(b) - rank(a)).flatMap(marksOf)]);
  const held = $derived(first ? [...own, ...first.flatMap(marksOf)] : marks);

  async function mount(ground: Ground) {
    const { mountPlace } = await import("#lib/map/place.ts");
    const colours = getComputedStyle(ground.container);
    return mountPlace({
      ...ground,
      inside,
      names: names.map((each) => (each.name === name ? { ...each, isMain: true } : each)),
      marks,
      spots: held,
      looks: kinds.map(({ id, tone, drawing }) => ({
        id,
        drawing,
        colour: colours.getPropertyValue(tone).trim(),
      })),
      onPick,
      onPoint: (name, at) => (pointed = name ? { name, at } : undefined),
    });
  }
  $effect(() => map?.show(marks, held));
  $effect(() => void map?.pick(chosen ? marksOf(chosen) : []));

  /** What the reader has asked for before the map was there. */
  let wanted = $state.raw<Shown>();
  $effect(() => {
    if (!map || !wanted) return;
    const row = wanted;
    wanted = undefined;
    go(row);
  });

  /** Moves to the spots of a row. */
  export function go(row: Shown) {
    if (!map) {
      wanted = row;
      return;
    }
    pointed = undefined;
    const [own] = row.spots.flatMap(({ floors }) => (floors ? [floors] : []));
    if (own && (floor < own[0] || floor > own[1])) floor = own[0];
    map.frame(marksOf(row));
  }
</script>

<MapFrame {mount} bind:map bind:isLost {whole}>
  {#if pointed}
    <p class="tip" style:left="{pointed.at.x}px" style:top="{pointed.at.y}px">{pointed.name}</p>
  {/if}
  {#if inside && inside.pictures.length > 1}
    <Floors count={inside.pictures.length} {floor} onChoose={(at) => (floor = at)} />
  {/if}
  {#snippet links()}
    {#if insideMap}<a href={insideMap}>Large map</a>{/if}
    {#if worldMap}<a href={worldMap}>{insideMap ? "World map" : "Large map"}</a>{/if}
  {/snippet}
</MapFrame>

<style>
  a + a {
    margin-left: var(--space-3);
  }
  .tip {
    position: absolute;
    z-index: 2;
    padding: 0.125rem 0.625rem 0.25rem;
    background: var(--ground-deep);
    translate: -50% calc(-100% - 1.5rem);
    white-space: nowrap;
    pointer-events: none;
  }
</style>
