<script lang="ts">
  import { onMount, tick, type Snippet } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import type { GroundName } from "#lib/map/place.ts";
  import { toMap } from "./mapover.ts";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import PlaceMap from "./PlaceMap.svelte";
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
    /** What holds for all versions. */
    note?: string | undefined;
    /** What a reader asks before where to get it, such as what a key opens. */
    before?: Snippet | undefined;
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
    note,
    before,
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
  /** The folds that are open, by their version. The map shows what the reader sees in the list. */
  const folds = new SvelteSet<string>();
  const fold = (key: string, isOpen: boolean) => void (isOpen ? folds.add(key) : folds.delete(key));
  const hasRest = $derived(folds.has(`${now} rest`));
  const hasDoubts = $derived(folds.has(`${now} doubts`));
  const isOnMap = ({ spots }: { spots: readonly unknown[] }) => spots.length > 0;
  const near = $derived(version.sources.rows.filter(isOnMap));
  /** All containers would cover the map. They show when a reader asks for them or when there is nothing else. */
  const first = $derived(near.every(({ isBulk }) => isBulk) ? near : near.filter(({ isBulk }) => !isBulk)); // prettier-ignore
  const marked = $derived([
    ...near.filter((row) => row.id === chosen || (first.includes(row) && !(hasRest && row.isSummed))), // prettier-ignore
    ...(hasRest ? version.sources.rest.flatMap(({ rows }) => rows.filter(isOnMap)) : []),
    ...(hasDoubts ? version.sources.unsure.rows.filter(isOnMap) : []),
  ]);
  const hasMap = $derived(all.some(({ sources }) => sources.rows.some(isOnMap)));
  const canShow = $derived(isReady && !isLost ? show : undefined);

  /** Another version is no step for the way back. The page stays where it is, because the version opens in its row. */
  async function pick(id: string) {
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- the page stays the same
    await goto(`#${id}`, { replace: true, reset: false });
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
  /** Someone chose a mark on the map. Its row can lie in a fold. */
  async function toRow(id: string | undefined) {
    chosen = id;
    const row = id && document.getElementById(id);
    if (!row) return;
    const fold = row.closest("details");
    if (fold) fold.open = true;
    await tick();
    row.querySelector("button")?.focus({ preventScroll: true });
    row.scrollIntoView({ block: "center" });
  }
</script>

{#snippet sourceMap()}
  <PlaceMap
    bind:this={map}
    bind:isLost
    rows={marked}
    {first}
    {name}
    centre={undefined}
    chosen={marked.find(({ id }) => id === chosen)}
    {names}
    insides={version.sources.insides}
    whole="Show every source"
    {worldMap}
    onPick={toRow}
  />
{/snippet}

<Page
  {below}
  map={hasMap ? sourceMap : undefined}
  {isMapFirst}
  label="Where to find {name}"
  chosen={marked.find(({ id }) => id === chosen)}
>
  {@render before?.()}
  {#if all.length > 1}
    <Part id="versions" title="Versions">
      {#if note}<p>{note}</p>{/if}
      <Versions
        {groups}
        {now}
        {isReady}
        onPick={pick}
        {chosen}
        onShow={canShow}
        onRest={(id, isOpen) => fold(`${id} rest`, isOpen)}
        onDoubts={(id, isOpen) => fold(`${id} doubts`, isOpen)}
      />
    </Part>
  {:else if version.sources.rows.length > 0 || version.withoutSource}
    <Part id="sources" title="Where to get it">
      <SourceList
        sources={version.sources}
        {chosen}
        onShow={canShow}
        onRest={(isOpen) => fold(`${version.id} rest`, isOpen)}
        onDoubts={(isOpen) => fold(`${version.id} doubts`, isOpen)}
      />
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
</style>
