<script lang="ts">
  import { onMount } from "svelte";
  import type { PageData } from "../../routes/(full)/places/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import Doubt from "./Doubt.svelte";
  import { game, titled } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import { useDone } from "./done.svelte.ts";
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import { toMap } from "./mapover.ts";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import QuestRow from "./QuestRow.svelte";
  import Rest from "./Rest.svelte";
  import type { PlaceRow } from "./rows.ts";
  import Rows from "./Rows.svelte";
  import Scene from "./Scene.svelte";
  import Show from "./Show.svelte";
  import Title from "./Title.svelte";
  import { toRow } from "./torow.ts";

  type Data = NonNullable<PageData["listed"]> & { region: null; around: NonNullable<PageData["around"]> }; // prettier-ignore
  /** A region with everything that lies at its places: first what there is to do, and then who and what is there. */
  const { data }: { data: Data } = $props();
  const { quests, helpers, beasts } = $derived(data.around);
  const isInside = ({ kind }: { kind: string }) => kind === "interiors";
  const outside = $derived(data.tiles.filter((tile) => !isInside(tile)));
  const inside = $derived(data.tiles.filter(isInside));
  const done = useDone();
  const count = $derived(quests.filter(({ id }) => done.has(id)).length);

  const marked = $derived([...quests, ...data.tiles]);
  const all = $derived([
    ...marked,
    ...helpers,
    ...beasts,
    ...data.rest.flatMap(({ rows }) => rows),
  ]);
  let map = $state<PlaceMap>();
  let chosen = $state.raw<(typeof all)[number]>();
  /** The map needs scripts, and so do the buttons that move it. */
  let ready = $state(false);
  let isLost = $state(false);
  onMount(() => (ready = true));
  async function show(id: string) {
    const item = all.find((each) => each.id === id)!;
    chosen = chosen === item ? undefined : item;
    if (!chosen) return;
    await toMap();
    map?.go(chosen as (typeof marked)[number]);
  }
  const onShow = $derived(ready && !isLost ? show : undefined);
  function pick(id: string | undefined) {
    chosen = all.find((item) => item.id === id);
    void toRow(chosen?.id);
  }
  const parts = $derived(
    [
      quests.length > 0 && { id: "quests", title: "Quests" },
      { id: "places", title: "Places" },
      inside.length > 0 && { id: "dungeons", title: "Dungeons and interiors" },
      helpers.length > 0 && { id: "merchants", title: "Merchants and services" },
      beasts.length > 0 && { id: "creatures", title: "Creatures" },
      data.rest.length > 0 && { id: "more", title: "Outside these places" },
    ].filter((part) => part !== false),
  );
  const listed = $derived(
    [
      quests.length > 0 && "quests",
      "places",
      inside.length > 0 && "dungeons",
      helpers.length > 0 && "merchants",
      beasts.length > 0 && "creatures",
    ].filter((part) => typeof part === "string"),
  );
</script>

<Head
  title={titled(data.name)}
  description="{data.name} in {game}: {listed.join(', ')} and a map."
  path="/places/{data.address}"
/>

<Scene picture={data.picture} position="50% {50 + 100 * (data.picture?.sky ?? 0)}%" alt={data.name}>
  <Title name={data.name}>{#snippet kind()}Region{/snippet}</Title>
</Scene>

{#snippet above()}
  <Opening pieces={data.opening} unconfirmed={data.unconfirmed} />
{/snippet}
{#snippet regionMap()}
  <PlaceMap
    bind:this={map}
    bind:isLost
    rows={marked as never}
    centre={undefined}
    name={data.name}
    chosen={chosen as never}
    names={data.names}
    whole="Show the whole region"
    worldMap={data.worldMap}
    onPick={pick}
  />
{/snippet}
{#snippet rows(some: readonly PlaceRow[])}
  <Rows>
    {#each some as { id, name, href, look, lines, value, kind, spots } (id)}
      {#snippet mark()}
        {#if onShow && spots.length > 0}
          <Show {kind} {name} isChosen={id === chosen?.id} onShow={() => onShow(id)} />
        {:else}<KindIcon id={kind} />{/if}
      {/snippet}
      <ListRow {id} {name} {href} {look} {lines} {value} {mark} isChosen={id === chosen?.id} />
    {/each}
  </Rows>
{/snippet}
{#snippet places()}
  <Part id="places" title="Places">
    <Cards items={outside} chosen={chosen?.id} {onShow} />
  </Part>
{/snippet}
{#snippet below()}
  {#if quests.length > 0}{@render places()}{/if}
  {#if inside.length > 0}
    <Part id="dungeons" title="Dungeons and interiors">
      <Cards items={inside} chosen={chosen?.id} {onShow} />
    </Part>
  {/if}
  {#if helpers.length > 0}
    <Part id="merchants" title="Merchants and services">{@render rows(helpers)}</Part>
  {/if}
  {#if beasts.length > 0}
    <Part id="creatures" title="Creatures">
      {#each Map.groupBy(beasts, ({ unconfirmed }) => unconfirmed ?? "") as [reason, some] (reason)}
        {#if reason}<p class="doubt"><Doubt text={reason} /></p>{/if}
        {@render rows(some)}
      {/each}
    </Part>
  {/if}
  {#if data.rest.length > 0}
    <Rest id="more" title="Outside these places" parts={data.rest} chosen={chosen?.id} {onShow} />
  {/if}
{/snippet}

<Page
  {parts}
  above={data.opening.length > 0 || data.unconfirmed ? above : undefined}
  map={regionMap}
  label="Map of {data.name}"
  chosen={chosen && { id: chosen.id, name: chosen.name }}
  isMapKept
  {below}
>
  {#if quests.length > 0}
    <Part id="quests" title="Quests">
      {#if count > 0}<p class="count">{count} of {quests.length} done</p>{/if}
      <ul>
        {#each quests as quest (quest.id)}
          <QuestRow
            {quest}
            isChosen={quest.id === chosen?.id}
            onShow={onShow && (() => onShow(quest.id))}
          />
        {/each}
      </ul>
    </Part>
  {:else}{@render places()}{/if}
</Page>

<style>
  .count {
    margin-bottom: var(--space-2);
    color: var(--ink-soft);
  }
  .doubt {
    margin: var(--space-3) 0 var(--space-1);
  }
</style>
