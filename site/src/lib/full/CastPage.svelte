<script lang="ts">
  import type { Snippet } from "svelte";
  import { toRow } from "./torow.ts";
  import type { GroundName } from "#lib/map/place.ts";
  import CastMap from "./CastMap.svelte";
  import { watchFolds } from "./folds.svelte.ts";
  import Page from "./Page.svelte";
  import type { StillGround } from "#lib/map/still.ts";
  import type { InsideMap, Row } from "./rows.ts";

  type Shown = Snippet<[chosen: string | undefined, show: ((id: string) => void) | undefined]>;
  interface Props {
    name: string;
    /** Everything that can stand on the map. The page shows the first ones at once. */
    rows: readonly Row[];
    first: readonly Row[];
    names: GroundName[];
    insides: readonly InsideMap[];
    worldMap: string;
    /** A picture with the title, across the page. Without it, the text begins with the title. */
    top?: Snippet<[chosen: string | undefined]> | undefined;
    /** Its parts in their order, for the links to them. */
    parts?: readonly { id: string; title: string }[];
    /** The id of the row that the map points at until the reader chooses. */
    start?: string | null | undefined;
    /** What the ground at the marks means. */
    legend?: string | undefined;
    /** What the circles around the marks mean. */
    circles?: string | undefined;
    /** The same map without movement. */
    still?: StillGround | undefined;
    /** What moves the map and stays with it, also while it covers a phone. */
    under?: Shown | undefined;
    /** Short parts below the map, beside a long list. */
    side?: Shown | undefined;
    /** What only some readers want to know, after the text. A phone shows it below the map. */
    rest?: Shown | undefined;
    /** What follows across the page. */
    below?: Shown | undefined;
    /** The text beside the map. It gets the id of the row that the map shows, and what it needs to move the map. */
    children: Shown;
  }
  const {
    name,
    rows,
    first,
    names,
    insides,
    worldMap,
    legend,
    circles,
    still,
    top,
    parts = [],
    start,
    under,
    side,
    rest,
    below,
    children,
  }: Props = $props();

  const { isOpened } = watchFolds();
  /** The map shows what stands open in the text. */
  const shown = $derived([...first, ...rows.filter((row) => !first.includes(row) && isOpened(row))]); // prettier-ignore
  let map = $state<CastMap>();
  let ready = $state(false);
  let isLost = $state(false);
  // Only the page of someone else brings another start.
  // svelte-ignore state_referenced_locally
  let chosen = $state.raw<Row | undefined>(rows.find(({ id }) => id === start));
  const hasMap = $derived(rows.some(({ spots }) => spots.length > 0));

  const canShow = $derived(ready && hasMap && !isLost ? show : undefined);

  function show(id: string) {
    const row = rows.find((each) => each.id === id)!;
    chosen = chosen === row ? undefined : row;
    if (chosen) void map?.go(row);
  }
  function pick(id: string | undefined) {
    chosen = rows.find((row) => row.id === id);
    void toRow(id);
  }
</script>

{#snippet castMap()}
  <CastMap
    bind:this={map}
    bind:ready
    bind:isLost
    {name}
    rows={shown}
    {names}
    {insides}
    {worldMap}
    {legend}
    {circles}
    {still}
    {chosen}
    onPick={pick}
  />
{/snippet}

{#snippet moving()}{@render under?.(chosen?.id, canShow)}{/snippet}
{#snippet beside()}{@render side?.(chosen?.id, canShow)}{/snippet}
{#snippet end()}{@render rest?.(chosen?.id, canShow)}{/snippet}
{#snippet across()}{@render below?.(chosen?.id, canShow)}{/snippet}

{@render top?.(chosen?.id)}
<Page
  {parts}
  map={hasMap ? castMap : undefined}
  under={under ? moving : undefined}
  label="Where to find {name}"
  {chosen}
  side={side ? beside : undefined}
  rest={rest ? end : undefined}
  below={below ? across : undefined}
>
  {@render children(chosen?.id, canShow)}
</Page>
