<script lang="ts">
  import type { PageData } from "../../routes/(full)/creatures/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { described, titled } from "#lib/build.ts";
  import Banner from "./Banner.svelte";
  import CreatureHero from "./CreatureHero.svelte";
  import CastPage from "./CastPage.svelte";
  import Homes from "./Homes.svelte";
  import { type Piece, textOf } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Rows from "./Rows.svelte";
  import Sayings from "./Sayings.svelte";
  import { capitalized, splitPlace } from "./words.ts";

  const { data }: { data: PageData } = $props();
  const MOST = 5;
  const first = $derived(data.homes.filter(({ unconfirmed }) => !unconfirmed));
  /**
   * The place whose numbers the page shows: the one that the reader chose, or else the first that needs no
   * special way, with the weakest.
   */
  const placeAt = (chosen: string | undefined) => data.homes.find(({ id }) => id === chosen) ?? first.find(({ way }) => !way) ?? first[0] ?? data.homes[0]; // prettier-ignore
  const viewAt = (chosen: string | undefined) => data.views[placeAt(chosen)?.view ?? 0]!;
  const isOne = $derived(data.views.length === 1);
  /** The level belongs to a place when it isn't the same in all of them. */
  const glanceAt = (chosen: string | undefined) => {
    const { glance } = viewAt(chosen);
    const place = placeAt(chosen);
    return isOne || !place
      ? glance
      : glance.map((fact) => fact.label === "Level" ? { ...fact, value: `${typeof fact.value === "string" ? fact.value : textOf(fact.value)} (${splitPlace(place.name).join("")})` } : fact); // prettier-ignore
  };
  /** Each place has two pieces: the word before it and its name. */
  const FEW = 2;
  /** Where a group lives: `In Westford and in Eastford` or a number of places. */
  const whichOf = ({ places }: (typeof data.drops)[number], isOther: boolean): Piece[] => {
    const count = places.length / 2;
    if (count > FEW) return [{ text: `In ${count} ${isOther ? "other " : ""}places` }];
    const [before, ...names] = places;
    return [{ ...before!, text: capitalized(before!.text) }, ...names];
  };
  /** What is dropped at the place that the page shows stands open. */
  const dropsAt = (chosen: string | undefined) => {
    const place = placeAt(chosen)?.name;
    const isHere = ({ places }: (typeof data.drops)[number]) => places.some(({ text }) => text === splitPlace(place ?? "")[1]); // prettier-ignore
    const here = data.drops.find(isHere) ?? data.drops[0];
    return { here, others: data.drops.filter((group) => group !== here) };
  };
  /** The parts in their order. Where nothing drops in the chosen place, it still drops elsewhere. */
  const parts = $derived.by(() => {
    const homes = { id: "homes", title: "Places" };
    return [
      ...(isOne ? [] : [homes]),
      { id: "fight", title: "Combat" },
      ...(isOne ? [homes] : []),
      ...(data.drops.some(({ drops }) => drops.length > 0)
        ? [{ id: "drops", title: "Drops" }]
        : []),
      ...(data.quests.length > 0 ? [{ id: "quests", title: data.quests.length === 1 ? "Quest" : "Quests" }] : []), // prettier-ignore
      ...(data.callers.length > 0 ? [{ id: "callers", title: "Summoned by" }] : []),
      ...(data.sayings.length > 0 ? [{ id: "sayings", title: "In books and on items" }] : []),
    ];
  });
</script>

<Head
  title={titled(data.name)}
  description={described([textOf(data.opening), `${data.numbers}.`].join(" ").trim())}
  path="/creatures/{data.address}"
/>

{#snippet sayings()}
  <Part id="sayings" title="In books and on items"><Sayings sayings={data.sayings} /></Part>
{/snippet}
{#snippet top(chosen: string | undefined)}
  {#if data.figure}
    <CreatureHero
      name={data.name}
      unconfirmed={data.unconfirmed}
      figure={data.figure}
      scene={data.scene}
      glance={glanceAt(chosen)}
    />
  {:else}
    <Banner
      name={data.name}
      unconfirmed={data.unconfirmed}
      scene={data.photos.scene}
      glance={glanceAt(chosen)}
    />
  {/if}
{/snippet}

{#snippet list(drops: (typeof data.drops)[number]["drops"])}
  <Rows>
    {#each drops as { name, href, look, amount, chance } (name)}
      <ListRow {name} {href} look={look ?? ""} many={amount} value={chance} />
    {/each}
  </Rows>
{/snippet}
{#snippet places(chosen: string | undefined, show: ((id: string) => void) | undefined)}
  <Part id="homes" title="Places">
    <Homes homes={data.homes} most={MOST} {chosen} onShow={show} said={data.unconfirmed} />
  </Part>
{/snippet}

{#snippet spoils(chosen: string | undefined)}
  {@const { here, others } = dropsAt(chosen)}
  {#if here && here.drops.length + others.length > 0}
    <Part id="drops" title="Drops">
      {#if others.length > 0}
        <p class="before"><Pieces pieces={whichOf(here, false)} />:</p>
      {/if}
      {@render list(here.drops)}
      {#each others as group (textOf(group.places))}
        {@const { places: own, drops } = group}
        <More title={textOf(whichOf(group, true))}>
          {#if own.length / 2 > FEW}<p class="before"><Pieces pieces={own} /></p>{/if}
          {@render list(drops)}
        </More>
      {/each}
    </Part>
  {/if}
  {#if data.quests.length > 0}
    <Part id="quests" title={data.quests.length === 1 ? "Quest" : "Quests"}>
      <Rows>
        {#each data.quests as { name, href, look, pieces } (href)}
          <ListRow {name} {href} {look} lines={[pieces]} />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if data.callers.length > 0}
    <Part id="callers" title="Summoned by">
      <Rows>
        {#each data.callers as { name, href, unconfirmed } (href)}
          <ListRow
            {name}
            {href}
            lines={unconfirmed ? [[{ text: `Unconfirmed. ${unconfirmed}` }]] : []}
          />
        {/each}
      </Rows>
    </Part>
  {/if}
{/snippet}

<CastPage
  {parts}
  name={data.name}
  rows={data.homes}
  first={first.length > 0 ? first : data.homes}
  names={data.names}
  insides={data.insides}
  worldMap={data.worldMap}
  {top}
  still={data.still}
  circles={data.circles}
  rest={data.drops.some(({ drops }) => drops.length > 0) ||
  data.quests.length + data.callers.length > 0
    ? spoils
    : undefined}
  below={data.sayings.length > 0 ? sayings : undefined}
>
  {#snippet children(chosen, show)}
    {@const { advice, attacks } = viewAt(chosen)}
    <!-- Where its level differs, the place comes first, because the numbers below follow it. -->
    {#if !isOne}{@render places(chosen, show)}{/if}
    {#if data.warnings.length + advice.length + attacks.length > 0 || data.armor}
      <Part id="fight" title="Combat">
        {#each data.warnings as pieces (textOf(pieces))}<p><Pieces {pieces} /></p>{/each}
        {#if advice.length > 0}
          <ul>
            {#each advice as pieces, at (at)}<li><Pieces {pieces} /></li>{/each}
          </ul>
        {/if}
        {#if attacks.length > 0 || data.armor}
          <More title="Full stats">
            {#if data.armor}<p>{data.armor}</p>{/if}
            <Rows>
              {#each attacks as { name, damage, notes }, at (at)}
                <ListRow {name} value={damage} unit="damage" lines={[[{ text: notes }]]} />
              {/each}
            </Rows>
          </More>
        {/if}
      </Part>
    {/if}
    {#if isOne}{@render places(chosen, show)}{/if}
  {/snippet}
</CastPage>

<style>
  ul {
    display: grid;
    gap: var(--space-2);
  }
  .before {
    margin-bottom: var(--space-2);
    color: var(--ink-soft);
  }
</style>
