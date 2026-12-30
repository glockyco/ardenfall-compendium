<script lang="ts">
  import { onMount } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import { useDone } from "#lib/full/done.svelte.ts";
  import { toMap } from "#lib/full/mapover.ts";
  import Page from "#lib/full/Page.svelte";
  import PlaceMap from "#lib/full/PlaceMap.svelte";
  import QuestShelf from "#lib/full/QuestShelf.svelte";
  import Title from "#lib/full/Title.svelte";
  import { toRow } from "#lib/full/torow.ts";

  const { data } = $props();
  const done = useDone();
  const all = $derived(data.regions.flatMap(({ quests }) => quests));
  const count = $derived(all.filter(({ id }) => done.has(id)).length);
  let isShort = $state(false);
  /** Whether only those show that a player can lose with a reply. */
  let isLosing = $state(false);
  const regions = $derived(
    isLosing
      ? data.regions
          .map((region) => ({ ...region, quests: region.quests.filter(({ loss }) => loss) }))
          .filter(({ quests }) => quests.length > 0)
      : data.regions,
  );
  const listed = $derived(regions.flatMap(({ quests }) => quests));
  const marked = $derived(isShort ? listed.filter(({ id }) => !done.has(id)) : listed);

  let map = $state<PlaceMap>();
  let chosen = $state.raw<(typeof all)[number]>();
  /** The map needs scripts, and so do the buttons that move it. */
  let ready = $state(false);
  let isLost = $state(false);
  onMount(() => (ready = true));

  async function show(id: string) {
    const quest = all.find((each) => each.id === id)!;
    chosen = chosen === quest ? undefined : quest;
    if (!chosen) return;
    await toMap();
    map?.go(chosen);
  }
  function pick(id: string | undefined) {
    chosen = all.find((quest) => quest.id === id);
    void toRow(chosen?.id);
  }
</script>

<Head
  title={titled("Quests")}
  description="All {all.length} quests in {game}: where they start, what you get for them and which ones you can't complete together."
  path="/quests"
/>
{#snippet above()}
  <div>
    <Title name="Quests" />
    {#if data.lost.isMostly || data.lost.byReply > 0}
      <p class="left" id="lost">
        {#if data.lost.isMostly}You lose most quests for good if whoever starts them dies.{/if}
        {#if data.lost.byReply > 0}
          A wrong reply can end at least {data.lost.byReply} of the {all.length}{data.lost.isMostly
            ? ", too"
            : ""}.
          <button
            type="button"
            class="link"
            class:for-scripts={!ready}
            onclick={() => (isLosing = !isLosing)}
          >
            {isLosing ? "Show all quests" : "Show only these"}
          </button>
        {/if}
      </p>
    {/if}
    {#if count > 0}
      <p class="left">
        {count} of {all.length} done
        <button type="button" class="link" onclick={() => (isShort = !isShort)}>
          {isShort ? "Show them" : "Hide them"}
        </button>
      </p>
    {/if}
  </div>
{/snippet}
{#snippet questMap()}
  <PlaceMap
    bind:this={map}
    bind:isLost
    rows={marked}
    name="Quests"
    centre={undefined}
    {chosen}
    names={data.names}
    whole="Show all quests"
    worldMap="/map?show=quests"
    onPick={pick}
  />
{/snippet}
<Page
  {above}
  map={questMap}
  label="Where the quests start"
  chosen={chosen && { id: chosen.id, name: chosen.name }}
  isMapKept
>
  {#each regions as region (region.id)}
    {#if !isShort || region.quests.some(({ id }) => !done.has(id))}
      <QuestShelf
        {region}
        {isShort}
        chosen={chosen?.id}
        onShow={ready && !isLost ? show : undefined}
      />
    {/if}
  {/each}
</Page>

<style>
  .left {
    margin-top: var(--space-2);
    color: var(--ink-soft);
  }
</style>
