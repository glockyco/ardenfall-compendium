<script lang="ts">
  import type { Snippet } from "svelte";
  import type { GroundName } from "#lib/map/place.ts";
  import { watchFolds } from "./folds.svelte.ts";
  import { type MapTie, tieMap } from "./maptie.svelte.ts";
  import Page from "./Page.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import type { StillGround } from "#lib/map/still.ts";
  import type { InsideMap, Row } from "./rows.ts";

  type Shown = Snippet<[tie: MapTie<Row>]>;
  interface Props {
    name: string;
    /** Everything that can stand on the map. The page shows the first ones at once. */
    rows: readonly Row[];
    first: readonly Row[];
    names: GroundName[];
    insides: readonly InsideMap[];
    worldMap: string;
    /** A picture with the title, across the page. Without it, the text begins with the title. */
    top?: Shown | undefined;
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
    /** The text beside the map. All of these get what ties the rows to the map. */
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
  const tie = tieMap({ rows: () => rows });
  // Only the page of someone else brings another start.
  // svelte-ignore state_referenced_locally
  if (start) tie.chosen = start;
  const hasMap = $derived(rows.some(({ spots }) => spots.length > 0));
</script>

{#snippet castMap()}
  <PlaceMap
    rows={shown}
    {name}
    centre={undefined}
    {names}
    {insides}
    {worldMap}
    {legend}
    {circles}
    {still}
  />
{/snippet}

{#snippet moving()}{@render under?.(tie)}{/snippet}
{#snippet beside()}{@render side?.(tie)}{/snippet}
{#snippet end()}{@render rest?.(tie)}{/snippet}
{#snippet across()}{@render below?.(tie)}{/snippet}

{@render top?.(tie)}
<Page
  {parts}
  map={hasMap ? castMap : undefined}
  under={under ? moving : undefined}
  label="Where to find {name}"
  side={side ? beside : undefined}
  rest={rest ? end : undefined}
  below={below ? across : undefined}
>
  {@render children(tie)}
</Page>
