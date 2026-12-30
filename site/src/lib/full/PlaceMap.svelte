<script lang="ts">
  import { untrack } from "svelte";
  import type { Point } from "#lib/map/camera.ts";
  import type { GroundName, PlaceMap, PlaceMark, Shown } from "#lib/map/place.ts";
  import { tracesOf } from "./traces.ts";
  import type { StillGround } from "#lib/map/still.ts";
  import type { Reach } from "../../../../pipeline/src/publish/document.ts";
  import { looks } from "./acts.ts";
  import Floors from "./Floors.svelte";
  import MapFrame, { type Ground } from "./MapFrame.svelte";
  import { mapTie } from "./maptie.svelte.ts";
  import MapTip from "./MapTip.svelte";
  import { onceEach } from "./person.ts";
  import type { InsideMap, RowSpot } from "./rows.ts";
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

  /** What stands on the map: a row of the page, or a way out of an interior. */
  interface Marked {
    id: string;
    kind: string;
    name: string;
    /** What its marks are called, where that isn't the name of the row. */
    label?: string;
    unconfirmed?: string;
    crime?: string;
    spots: readonly Pick<RowSpot, "x" | "y" | "z" | "inside" | "name" | "who">[];
    reaches?: readonly Reach[];
    round?: readonly Pick<RowSpot, "x" | "z">[];
    isMapOnly?: boolean;
  }
  interface Props {
    /** The rows that the first view holds. Without them, it holds everything. */
    first?: readonly Marked[] | undefined;
    /** What the map shows from the start. The order of the kinds decides what lies on top. */
    rows: readonly Marked[];
    name: string;
    /** The middle of the place. A region and an interior have none. */
    centre: Point | undefined;
    names: GroundName[];
    /** What the button for the first view of the world says. */
    whole?: string;
    /** The world map at this place. */
    worldMap: string | null;
    /** The interiors in which some of the rows lie. */
    insides?: readonly InsideMap[];
    /** What the ground at the marks means, where the page doesn't say it beside the map. */
    legend?: string | undefined;
    /** What the circles around the marks mean. It shows only while the map draws one. */
    circles?: string | undefined;
    /** The ground of the same map without movement. */
    still?: StillGround | undefined;
  }
  /** The map beside the rows of a page, which `tieMap` ties to them. */
  const {
    rows,
    first,
    name,
    centre,
    names,
    whole = "Show the whole place",
    worldMap,
    insides = [],
    legend,
    circles,
    still,
  }: Props = $props();
  const tie = mapTie<Marked>()!;
  /** The row that the reader has chosen. */
  const chosen = $derived(tie.row);

  let map = $state.raw<PlaceMap>();
  let pointed = $state.raw<{ name: string; at: Point }>();
  let isUnloaded = $state(false);
  /** How many marks of a list that has changed lie outside the part of the map that the reader has moved to. */
  let outside = $state(0);
  /** Whether the map draws a circle around a mark. */
  let hasCircle = $state(false);

  // The reader decides which map shows from here on.
  // svelte-ignore state_referenced_locally
  let now = $state(firstScene((first ?? rows).flatMap(({ spots }) => spots)));
  /** What the map has to show when the list beside it shows other rows. */
  const wholeOf = () => firstScene((first ?? rows).flatMap(({ spots }) => spots));
  // svelte-ignore state_referenced_locally
  let list = (first ?? rows).map(({ id }) => id).join();
  $effect(() => {
    const next = (first ?? rows).map(({ id }) => id).join();
    if (next === list) return;
    list = next;
    untrack(() => {
      if (now !== wholeOf()) enter(wholeOf());
    });
  });
  const inside = $derived(insides.find(({ address }) => address === now));
  let lifted = $state(0);
  const floors = $derived(inside?.floors ?? [0]);

  const rank = ({ kind }: Marked) => looks.findIndex(({ id }) => id === kind);
  const marksOf = (row: Marked, address = now): PlaceMark[] =>
    row.spots
      .filter((spot) => spot.inside === address)
      .map((spot) => {
        const range = inside && rangeOf(inside, spot);
        const called = spot.name ?? row.label ?? row.name;
        return {
          row: row.id,
          // The map says already which interior it shows, so a mark in it has the name of what is there.
          name: called === inside?.name ? name : called,
          kind: row.kind,
          unconfirmed: row.unconfirmed !== undefined,
          x: spot.x,
          y: spot.z,
          ...(row.crime ? { isCrime: true } : {}),
          ...(spot.who ? { who: spot.who } : {}),
          ...(range ? { range } : {}),
        };
      });
  /** The ways into the interiors with something in them, on the world map. */
  const entrancesTo = (some: readonly Marked[], isCounted: boolean): PlaceMark[] =>
    insides.flatMap(({ address, name, entrances }) => {
      const own = some.filter(({ spots }) => spots.some((spot) => spot.inside === address));
      const count = own.flatMap((row) => marksOf(row, address)).length;
      if (count === 0) return [];
      // The number stands at the first way in, because two would look like twice as many.
      return entrances.map(({ x, z }, at) => ({
        row: "",
        name,
        kind: "interiors",
        unconfirmed: own.every(({ unconfirmed }) => unconfirmed !== undefined),
        x,
        y: z,
        into: address,
        ...(isCounted && at === 0 ? { count } : {}),
      }));
    });
  /** The ways out of an interior, unless a row of the page stands for them. */
  const waysOut = $derived(
    !inside
      ? []
      : marksOf({
          id: "",
          kind: "ways",
          name: "",
          spots: inside.ways
            .filter(
              ({ x, z }) =>
                !rows.some(({ spots }) => spots.some((spot) => spot.x === x && spot.z === z)),
            )
            .map((way) => ({ ...way, inside: inside.address })),
        }),
  );

  /** The place itself lies below what is there. */
  const own = $derived(
    centre && !inside ? [{ ...centre, row: "", name, kind: "places", unconfirmed: false }] : [],
  );
  const shownOf = (some: readonly Marked[]) => [
    ...own,
    ...(inside ? [] : entrancesTo(some, true)),
    // The chosen mark of someone comes before their others, and then what matters most.
    ...onceEach([
      ...(chosen && some.includes(chosen) ? marksOf(chosen) : []),
      ...some
        .filter((row) => row !== chosen)
        .toSorted((a, b) => rank(a) - rank(b))
        .flatMap((row) => marksOf(row)),
    ]).reverse(),
  ];
  const marks = $derived([...waysOut, ...shownOf(rows)]);
  /** What the first view of the world has in it. */
  const held = $derived(shownOf(first ?? rows));
  /** Every mark of a row on this map. What lies in an interior has the ways in there. */
  const allOf = (row: Marked) => [...marksOf(row), ...(inside ? [] : entrancesTo([row], false))];
  const picked = $derived(chosen ? allOf(chosen) : []);
  const pointedRows = $derived(tie.pointed.flatMap((id) => tie.find(id) ?? []));
  const lit = $derived(pointedRows.flatMap(allOf));
  /** The rows of a mark. One that stands for others has all of theirs, and a way into an interior those in there. */
  const rowsOf = ({ row, heap, into }: PlaceMark): string[] => [
    ...new Set(
      into
        ? rows.filter(({ spots }) => spots.some(({ inside }) => inside === into)).map(({ id }) => id) // prettier-ignore
        : (heap ?? [{ row }]).map((each) => each.row).filter(Boolean),
    ),
  ];
  const drawnFor = (row: Marked, isPicked: boolean) =>
    row.spots.some((spot) => spot.inside === now) ? tracesOf(row, isPicked) : [];
  /** The chosen one lies on top. */
  const traces = $derived([
    ...rows.filter((row) => row !== chosen).flatMap((row) => drawnFor(row, false)),
    ...(chosen ? drawnFor(chosen, true) : []),
  ]);
  const scenes = $derived(
    scenesOf(
      insides,
      rows.flatMap(({ spots }) => spots),
      now,
    ),
  );
  const shown = $derived<Shown>({
    inside: inside && drawnOf(inside),
    marks,
    // An interior shows all of its ground, so that a reader sees where in it a mark is. The world shows the marks with
    // some ground around them.
    spots: inside
      ? []
      : [
          ...held,
          ...(first ?? rows)
            .flatMap((row) => drawnFor(row, false))
            .flatMap(({ points }) => points.map(([x, y]) => ({ x, y }))),
        ],
    picked,
    traces,
    lifted,
  });

  async function mount(ground: Ground) {
    const { mountPlace } = await import("#lib/map/place.ts");
    const colours = getComputedStyle(ground.container);
    return mountPlace({
      ...ground,
      ...shown,
      names: names.map((each) => (each.name === name ? { ...each, isMain: true } : each)),
      looks: looks.map(({ id, title, tone, drawing }) => ({
        id,
        title,
        drawing,
        colour: colours.getPropertyValue(tone).trim(),
      })),
      onPick: press,
      onStack: () => (lifted = nextFloor(lifted, floors)),
      onOutside: (count) => (outside = count),
      onTrace: (isDrawn) => (hasCircle = isDrawn),
      onPoint(mark, at) {
        pointed = mark && { name: mark.name, at };
        tie.point(mark ? rowsOf(mark) : []);
      },
    });
  }
  /** What the map showed last, for when the next one doesn't load. */
  let last: string | undefined;
  $effect(() => {
    if (!map) return;
    const next = now;
    map.show(shown).then(
      () => {
        last = next;
        isUnloaded = false;
      },
      (error: unknown) => {
        console.error(error);
        isUnloaded = true;
        now = last;
      },
    );
  });
  $effect(() => map?.point(lit));
  // Without floors to choose, the ground over a mark goes only for that mark.
  $effect(() => {
    if (!chosen && floors.length === 1) lifted = 0;
  });

  function enter(address: string | undefined) {
    pointed = undefined;
    tie.point([]);
    lifted = 0;
    now = address;
  }
  function press(mark: PlaceMark | undefined) {
    if (mark?.into) return enter(mark.into);
    if (mark && !mark.row) return;
    tie.pick(mark?.row);
    const row = rows.find(({ id }) => id === mark?.row);
    if (row) lifted = liftedFor(mark!.range, lifted, floors);
  }

  /** What the reader has asked for before the map was there. */
  let wanted = $state.raw<Marked>();
  $effect(() => {
    if (!map || !wanted) return;
    const row = wanted;
    wanted = undefined;
    void map.show(shown).then(() => map?.frame(allOf(row)));
  });

  /** Shows the spots of a row, in the interior where they lie. */
  function go(row: Marked) {
    pointed = undefined;
    // A row with spots on this map and on others stays here.
    if (!row.spots.some(({ inside }) => inside === now)) enter(row.spots[0]?.inside);
    const own = marksOf(row);
    if (!own.some(({ range }) => !range || (lifted >= range[0] && lifted <= range[1])))
      lifted = liftedFor(own[0]?.range, lifted, floors);
    wanted = row;
  }
  tie.map = { go };
</script>

{#snippet unmoved()}
  <StillMap
    ground={still!}
    pins={[]}
    dots={[]}
    ways={[]}
    hrefOf={(id) => (rows.some((row) => row.id === id && row.isMapOnly) ? undefined : `#${id}`)}
    marks={marks.filter(({ row }) => row)}
    {traces}
  />
{/snippet}

<MapFrame
  {mount}
  bind:map
  bind:isLost={tie.isLost}
  whole={inside ? `Show all of ${inside.name}` : whole}
  still={still ? unmoved : undefined}
>
  {#snippet above()}
    {#if scenes.length > 1}<Scenes {scenes} {now} onChoose={enter} />{/if}
  {/snippet}
  {#if pointed}<MapTip {...pointed} />{/if}
  {#if floors.length > 1}
    <Floors
      count={floors.length}
      floor={floorAt(lifted, floors)}
      onChoose={(at) => (lifted = floors[at]!)}
    />
  {/if}
  {#if outside > 0}
    <button type="button" class="outside" onclick={() => map?.reset()}>
      {outside} more outside
    </button>
  {/if}
  {#if isUnloaded}<p class="unloaded" role="status">This map didn't load.</p>{/if}
  {#snippet links()}
    {#if legend}<p>{legend}</p>{/if}
    {#if inside}
      {@const depth = legendOf(floors.length, inside.shapes.endsWith("/all.json"))}
      {@const item = worldMap?.match(/item=[^&]+/)?.[0]}
      {#if depth}<p>{depth}</p>{/if}
      <a href="/map?inside={inside.address}{item ? `&${item}` : ''}">Large map</a>
    {:else if worldMap}<a href={worldMap}>Large map</a>{/if}
    <!-- It keeps its room, or the map would change its size, and with that its circles. -->
    {#if circles}<span class="circles" class:unseen={!hasCircle && !tie.isLost}>
        {circles}
      </span>{/if}
    {#if inside && inside.name !== name}<a href="/places/{inside.address}">{inside.name}</a>{/if}
  {/snippet}
</MapFrame>

<style>
  .unseen {
    visibility: hidden;
  }
  .outside {
    position: absolute;
    top: 0.625rem;
    left: 0.625rem;
    min-height: 2.75rem;
    padding: 0 var(--space-3);
    border: 0;
    background: var(--panel-raised);
    clip-path: var(--chipped);
    color: var(--ink);
    font: inherit;
    font-size: var(--text-small);
    font-weight: 800;
    cursor: pointer;
  }
  .outside:hover {
    color: var(--beam);
  }
  .outside:focus-visible {
    outline-offset: -4px;
  }
  p {
    margin: 0;
  }
  a + a,
  a + .circles {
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
