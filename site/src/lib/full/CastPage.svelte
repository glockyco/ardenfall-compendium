<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import type { GroundName } from "#lib/map/place.ts";
  import CastMap from "./CastMap.svelte";
  import Page from "./Page.svelte";
  import type { Row } from "./rows.ts";

  type Shown = Snippet<[chosen: string | undefined, show: ((id: string) => void) | undefined]>;
  interface Props {
    name: string;
    /** Everything that can stand on the map. The page shows the first ones at once. */
    rows: readonly Row[];
    first: readonly Row[];
    names: GroundName[];
    worldMap: string;
    /** A picture with the title, across the page. Without it, the text begins with the title. */
    top?: Snippet | undefined;
    /** Whether the text is a table or has two columns. */
    isTextWide?: boolean;
    /** What goes on below the text and the map. */
    more?: Snippet | undefined;
    /** What stands below the map, beside a long list. */
    beside?: Shown | undefined;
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
    worldMap,
    top,
    isTextWide = false,
    more,
    beside,
    below,
    children,
  }: Props = $props();

  let map = $state<CastMap>();
  let ready = $state(false);
  let isLost = $state(false);
  let chosen = $state.raw<Row>();
  const hasMap = $derived(rows.some(({ spots }) => spots.length > 0));

  const canShow = $derived(ready && hasMap && !isLost ? show : undefined);

  function show(id: string) {
    const row = rows.find((each) => each.id === id)!;
    chosen = chosen === row ? undefined : row;
    if (chosen) void map?.go(row);
  }
  async function pick(id: string | undefined) {
    chosen = rows.find((row) => row.id === id);
    if (!id) return;
    const element = document.getElementById(id);
    const fold = element?.closest("details");
    if (fold) fold.open = true;
    await tick();
    element?.querySelector("button")?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: "center" });
  }
</script>

{#snippet castMap()}
  <CastMap
    bind:this={map}
    bind:ready
    bind:isLost
    {name}
    rows={first}
    {names}
    {worldMap}
    {chosen}
    onPick={pick}
  />
{/snippet}

{#snippet parts()}{@render beside?.(chosen?.id, canShow)}{/snippet}

{@render top?.()}
<Page
  {more}
  beside={beside ? parts : undefined}
  map={hasMap ? castMap : undefined}
  label="Where to find {name}"
  {chosen}
  isNarrow
  isSplit
  {isTextWide}
>
  {@render children(chosen?.id, canShow)}
</Page>
{#if below}<div class="below">{@render below(chosen?.id, canShow)}</div>{/if}

<style>
  .below {
    padding: 0 var(--sides) var(--space-6);
  }
  @media (min-width: 62.01rem) {
    .below {
      --columns: 3;
    }
  }
</style>
