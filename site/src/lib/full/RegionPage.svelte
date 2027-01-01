<script lang="ts">
  import BugNote from "./BugNote.svelte";
  import type { PageData } from "../../routes/(full)/places/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import { useDone } from "./done.svelte.ts";
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import { tieMap } from "./maptie.svelte.ts";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import QuestRow from "./QuestRow.svelte";
  import Rest from "./Rest.svelte";
  import type { PlaceRow } from "./rows.ts";
  import Rows from "./Rows.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";
  import { atPlace, placeInText, someOf } from "./words.ts";

  type Data = NonNullable<PageData["listed"]> & { region: null; around: NonNullable<PageData["around"]> }; // prettier-ignore
  /** A region with everything that lies at its places: first what there is to do, and then who and what is there. */
  const { data }: { data: Data } = $props();
  const { quests, helpers, beasts } = $derived(data.around);
  const isInside = ({ kind }: { kind: string }) => kind === "interiors";
  /** A single one stands with the others, because it would fill a line of its own. Its card says what it is. */
  const isApart = $derived(Math.min(data.tiles.filter(isInside).length, data.tiles.filter((tile) => !isInside(tile)).length) > 1); // prettier-ignore
  const outside = $derived(isApart ? data.tiles.filter((tile) => !isInside(tile)) : data.tiles);
  const inside = $derived(isApart ? data.tiles.filter(isInside) : []);
  const done = useDone();
  const count = $derived(quests.filter(({ id }) => done.has(id)).length);

  const marked = $derived([...quests, ...data.tiles]);
  const all = $derived([
    ...marked,
    ...helpers,
    ...beasts,
    ...data.rest.flatMap(({ rows }) => rows),
  ]);
  tieMap({ rows: () => all });
  const elsewhere = $derived(`Elsewhere ${atPlace(data.name)}`);
  const parts = $derived(
    [
      quests.length > 0 && { id: "quests", title: "Quests" },
      { id: "places", title: "Places" },
      inside.length > 0 && { id: "dungeons", title: "Dungeons and interiors" },
      helpers.length > 0 && { id: "merchants", title: "Merchants and services" },
      beasts.length > 0 && { id: "creatures", title: "Creatures" },
      data.rest.length > 0 && { id: "more", title: elsewhere },
    ].filter((part) => part !== false),
  );
</script>

<Head
  title={data.name}
  description={[
    data.description || `${data.name} is a region in ${game}.`,
    `Places there: ${someOf(data.tiles.map(({ name }) => placeInText(name)))}.`,
  ].join(" ")}
  path="/places/{data.address}"
/>

<Scene picture={data.picture} position="50% {50 + 100 * (data.picture?.sky ?? 0)}%" alt={data.name}>
  <Title name={data.name}>
    {#snippet kind()}
      <span>
        {#if data.whereabouts.length > 0}<Pieces pieces={data.whereabouts} />{:else}Region{/if}
      </span>
      {#if data.enemies}<span>{data.enemies}</span>{/if}
    {/snippet}
  </Title>
</Scene>

{#snippet above()}
  <Opening pieces={data.opening}>
    {#each data.bugs as { href, text, lastSeen } (href)}
      <BugNote {href} pieces={[{ text }]} {lastSeen} />
    {/each}
  </Opening>
{/snippet}
{#snippet regionMap()}
  <PlaceMap
    rows={marked}
    centre={undefined}
    name={data.name}
    names={data.names}
    whole="Show the whole region"
    worldMap={data.worldMap}
  />
{/snippet}
{#snippet rows(some: readonly PlaceRow[])}
  <Rows>
    {#each some as { id, name, href, look, lines, value, kind } (id)}
      {#snippet mark()}<KindIcon id={kind} />{/snippet}
      <ListRow {id} {name} {href} {look} {lines} {value} {mark} />
    {/each}
  </Rows>
{/snippet}
{#snippet places()}
  <Part id="places" title="Places">
    <Cards items={outside} />
  </Part>
{/snippet}
{#snippet below()}
  {#if quests.length > 0}{@render places()}{/if}
  {#if inside.length > 0}
    <Part id="dungeons" title="Dungeons and interiors">
      <Cards items={inside} />
    </Part>
  {/if}
  {#if helpers.length > 0}
    <Part id="merchants" title="Merchants and services">{@render rows(helpers)}</Part>
  {/if}
  {#if beasts.length > 0}
    <Part id="creatures" title="Creatures">
      <Cards items={beasts} isSlim />
    </Part>
  {/if}
  {#if data.rest.length > 0}
    <Rest id="more" title={elsewhere} parts={data.rest} />
  {/if}
{/snippet}

<Page
  {parts}
  above={data.opening.length + data.bugs.length > 0 ? above : undefined}
  map={regionMap}
  label="Map of {data.name}"
  isMapKept
  {below}
>
  {#if quests.length > 0}
    <Part id="quests" title="Quests">
      {#if count > 0}<p class="count">{count} of {quests.length} done</p>{/if}
      <ul>
        {#each quests as quest (quest.id)}<QuestRow {quest} />{/each}
      </ul>
    </Part>
  {:else}{@render places()}{/if}
</Page>

<style>
  .count {
    color: var(--ink-soft);
    font: var(--font-small);
  }
</style>
