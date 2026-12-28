<script lang="ts">
  import { onMount, tick, type Snippet } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import type { GroundName } from "#lib/map/place.ts";
  import { watchFolds } from "./folds.svelte.ts";
  import { toMap } from "./mapover.ts";
  import { toRow } from "./torow.ts";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import type { WayRow } from "./itemsources.ts";
  import type { Piece } from "./links.ts";
  import Pieces from "./Pieces.svelte";
  import SourceList from "./SourceList.svelte";
  import type { VersionGroup } from "./versiongroups.ts";
  import Versions from "./Versions.svelte";

  interface Props {
    /** What the page is about. */
    name: string;
    groups: readonly VersionGroup[];
    /** The version that a reader sees first. The address can name another. */
    start: string;
    /** The version that stands open. */
    now?: string;
    names: GroundName[];
    worldMap: string;
    /** Whether a long text stands below the list, such as that of a book. On a phone the map then comes before both. */
    isMapFirst?: boolean;
    /** Over the ways when there is only one version. */
    title?: string | undefined;
    /** What a reader asks before where to get it, such as what a key opens. It gets the row on the map and `onShow`. */
    before?: Snippet<[string | undefined, ((id: string) => void) | undefined]> | undefined;
    /** The rows in it, which the map shows for every version. */
    uses?: readonly WayRow[];
    /** How to fly to the islands, once for all rows that only ask for it. */
    flight?: readonly Piece[] | undefined;
    /** What follows below the versions, beside the map. */
    children?: Snippet | undefined;
    below?: Snippet | undefined;
  }
  /** The versions of an item or a spell with all ways to get them, and the map that shows those of the open one. */
  let {
    name,
    groups,
    start,
    now = $bindable(start),
    names,
    worldMap,
    isMapFirst = false,
    title = "Where to get it",
    before,
    uses = [],
    flight,
    children,
    below,
  }: Props = $props();
  const all = $derived(groups.flatMap(({ list }) => list));

  // The address names a version, also when a link on the same page or the search changes it.
  const asked = $derived(page.url.hash.slice(1));
  let isReady = $state(false);
  onMount(() => (isReady = true));
  $effect.pre(() => {
    now = isReady && all.some(({ id }) => id === asked) ? asked : start;
  });
  const version = $derived(all.find(({ id }) => id === now) ?? all[0]!);

  let map = $state<PlaceMap>();
  let isLost = $state(false);
  let chosen = $state<string>();
  const { isOpened } = watchFolds();
  const isOnMap = ({ spots }: { spots: readonly unknown[] }) => spots.length > 0;
  const near = $derived(version.sources.rows.filter(isOnMap));
  /** All containers would cover the map. They show when a reader asks for them or when there is nothing else. */
  const first = $derived(near.every(({ isBulk }) => isBulk) ? near : near.filter(({ isBulk }) => !isBulk)); // prettier-ignore
  /** What a reader has unfolded. The map shows what stands open in the list. */
  const more = $derived(
    [...version.sources.rest.flatMap(({ rows }) => rows), ...version.sources.unsure.rows].filter(
      (row) => isOnMap(row) && isOpened(row),
    ),
  );
  const listed = $derived([
    ...uses.filter(isOnMap),
    ...first.filter(({ isSummed }) => !isSummed || !version.sources.rest.some(({ rows }) => rows.some(isOpened))), // prettier-ignore
    ...more,
  ]);
  const marked = $derived([...near.filter((row) => row.id === chosen && !listed.includes(row)), ...listed]); // prettier-ignore
  const hasMap = $derived(
    uses.some(isOnMap) || all.some(({ sources }) => sources.rows.some(isOnMap)),
  );
  const canShow = $derived(isReady && !isLost ? show : undefined);

  /** Another version is no step for the way back. The page stays where it is, because the version opens in its row. */
  async function pick(id: string) {
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- the page stays the same
    await goto(`#${id}`, { replace: true, reset: false });
    await tick();
    // One above it closes and moves it up.
    document.querySelector(`#${CSS.escape(id)} tr`)?.scrollIntoView({ block: "nearest" });
  }
  // What the map shows belongs to one version.
  $effect(() => {
    void version;
    chosen = undefined;
  });

  async function show(id: string) {
    chosen = chosen === id ? undefined : id;
    const row = marked.find((each) => each.id === chosen);
    if (!row) return;
    await toMap();
    map?.go(row);
  }
  /** Someone chose a mark on the map. */
  function choose(id: string | undefined) {
    chosen = id;
    void toRow(id);
  }
</script>

{#snippet sourceMap()}
  <PlaceMap
    bind:this={map}
    bind:isLost
    rows={marked}
    first={listed}
    {name}
    centre={undefined}
    chosen={marked.find(({ id }) => id === chosen)}
    {names}
    insides={version.sources.insides}
    whole="Show every source"
    {worldMap}
    onPick={choose}
  />
{/snippet}

{#snippet flown()}
  {#if flight}<p class="flight"><Pieces pieces={flight} /></p>{/if}
{/snippet}

<Page
  {below}
  map={hasMap ? sourceMap : undefined}
  {isMapFirst}
  label="Where to find {name}"
  chosen={marked.find(({ id }) => id === chosen)}
>
  {@render before?.(chosen, canShow)}
  {#if all.length > 1}
    <Part id="versions" title="Versions">
      <Versions {groups} {now} {isReady} onPick={pick} {chosen} onShow={canShow} />
      {@render flown()}
    </Part>
  {:else if version.sources.rows.length > 0 || version.withoutSource}
    <Part id="sources" {title}>
      <SourceList sources={version.sources} {chosen} onShow={canShow} />
      {@render flown()}
      {#if version.withoutSource}<p>{version.withoutSource}</p>{/if}
    </Part>
  {/if}
  {@render children?.()}
</Page>

<style>
  p {
    margin-bottom: var(--space-2);
    color: var(--ink-soft);
  }
  .flight {
    margin-top: var(--space-2);
  }
</style>
