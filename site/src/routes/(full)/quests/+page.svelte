<script lang="ts">
  import { onMount } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import { useDone } from "#lib/full/done.svelte.ts";
  import { tieMap } from "#lib/full/maptie.svelte.ts";
  import Page from "#lib/full/Page.svelte";
  import NewHere from "#lib/full/NewHere.svelte";
  import PlaceMap from "#lib/full/PlaceMap.svelte";
  import { viewOf } from "#lib/full/photos.ts";
  import ListRow from "#lib/full/ListRow.svelte";
  import Part from "#lib/full/Part.svelte";
  import QuestShelf from "#lib/full/QuestShelf.svelte";
  import Rows from "#lib/full/Rows.svelte";
  import Title from "#lib/full/Title.svelte";

  const { data } = $props();
  const BESIDES = "Services and achievements you can lose";
  const done = useDone();
  const all = $derived(data.regions.flatMap(({ quests }) => quests));
  const count = $derived(all.filter(({ id }) => done.has(id)).length);
  let isShort = $state(false);
  /** Whether only those show that a player can lose with a reply or for another quest. */
  let isLosing = $state(false);
  const regions = $derived(
    isLosing
      ? data.regions
          .map((region) => ({
            ...region,
            quests: region.quests.filter(({ isAtRisk }) => isAtRisk),
          }))
          .filter(({ quests }) => quests.length > 0)
      : data.regions,
  );
  const listed = $derived(regions.flatMap(({ quests }) => quests));
  /** A region without a quest that is left goes, when the reader has hidden the others. */
  const shelves = $derived(
    isShort ? regions.filter(({ quests }) => quests.some(({ id }) => !done.has(id))) : regions,
  );
  const marked = $derived(isShort ? listed.filter(({ id }) => !done.has(id)) : listed);

  tieMap({ rows: () => all });
  let ready = $state(false);
  onMount(() => {
    const address = new URLSearchParams(location.search);
    [isShort, isLosing] = [address.has("left"), address.has("lost")];
    ready = true;
  });
  /** The address keeps what the list shows, for a reload, the way back and whoever gets the link. */
  $effect(() => {
    if (!ready) return;
    const search = [...(isShort ? ["left"] : []), ...(isLosing ? ["lost"] : [])].join("&");
    if (search !== location.search.slice(1))
      history.replaceState(history.state, "", location.pathname + (search && `?${search}`) + location.hash); // prettier-ignore
  });
</script>

<Head
  title={titled("Quests")}
  description="All {all.length} quests in {game}: where they start, what you get for them and which ones you can't complete together."
  path="/quests"
/>
{#snippet above()}
  <div>
    <Title name="Quests" />
    {#if data.start}<div class="left"><NewHere start={data.start} /></div>{/if}
    {#if data.lost.isMostly || data.lost.atRisk > 0}
      <p class="left" id="lost">
        {#if data.lost.isMostly}If a quest giver dies, you usually lose the quest.{/if}
        {#if data.lost.atRisk > 0}
          You can {data.lost.isMostly ? "also " : ""}lose some quests if you choose a wrong reply or
          complete another quest first.
          <button
            type="button"
            class="link"
            class:for-scripts={!ready}
            onclick={() => (isLosing = !isLosing)}
          >
            {isLosing ? "Show all quests" : `Show these ${data.lost.atRisk} quests`}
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
    rows={marked}
    name="Quests"
    centre={undefined}
    names={data.names}
    whole="Show all quests"
    worldMap="/map?show=quests"
  />
{/snippet}
<Page
  {above}
  parts={[
    ...shelves.map(({ id, name, picture }) => ({ id, title: name, look: viewOf(picture) })),
    ...(data.besides.length > 0 ? [{ id: "besides", title: BESIDES }] : []),
  ]}
  isHeld
  hasJumps={false}
  map={questMap}
  label="Where the quests start"
  isMapKept
>
  {#each shelves as region (region.id)}<QuestShelf {region} {isShort} />{/each}
  {#if data.besides.length > 0}
    <Part id="besides" title={BESIDES}>
      <Rows>
        {#each data.besides as { name, href, look, lines } (href)}
          <ListRow {name} {href} look={look ?? ""} {lines} />
        {/each}
      </Rows>
    </Part>
  {/if}
</Page>

<style>
  .left {
    margin-top: var(--space-2);
  }
</style>
