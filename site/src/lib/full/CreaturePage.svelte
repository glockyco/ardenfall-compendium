<script lang="ts">
  import type { PageData } from "../../routes/(full)/creatures/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import CastHero from "./CastHero.svelte";
  import CreatureHero from "./CreatureHero.svelte";
  import CastPage from "./CastPage.svelte";
  import FactList from "./FactList.svelte";
  import Homes from "./Homes.svelte";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import Rows from "./Rows.svelte";
  import Sayings from "./Sayings.svelte";

  const { data }: { data: PageData } = $props();
  const MOST = 4;
  /** Nothing that it drops comes from all of them, which one sentence says for the whole list. */
  const isUneven = $derived(data.drops.every(({ isSure }) => !isSure));
  const first = $derived(data.homes.filter(({ unconfirmed }) => !unconfirmed));
</script>

<Head
  title={titled(data.name)}
  description="How to fight the {data.name} in {game}, what it drops and where it lives."
  path="/creatures/{data.address}"
/>

{#snippet sayings()}
  <Part id="sayings" title="In books and on items"><Sayings sayings={data.sayings} /></Part>
{/snippet}
{#snippet top()}
  {#if data.figure}
    <CreatureHero
      name={data.name}
      opening={data.opening}
      unconfirmed={data.unconfirmed}
      figure={data.figure}
      scene={data.scene}
      glance={data.glance}
    />
  {:else}
    <CastHero
      name={data.name}
      opening={data.opening}
      unconfirmed={data.unconfirmed}
      photos={data.photos}
    >
      <FactList facts={data.glance} />
    </CastHero>
  {/if}
{/snippet}

<CastPage
  name={data.name}
  rows={data.homes}
  first={first.length > 0 ? first : data.homes}
  names={data.names}
  worldMap={data.worldMap}
  {top}
  isTextWide
  below={data.sayings.length > 0 ? sayings : undefined}
>
  {#snippet children(chosen, show)}
    {#if data.advice.length > 0 || data.armor}
      <Part id="fight" title="Fighting it" isMinor>
        <ul>
          {#each data.advice as line (line)}<li>{line}</li>{/each}
        </ul>
        {#if data.attacks.length > 0 || data.armor}
          <More title="All numbers">
            {#if data.armor}<p>{data.armor}</p>{/if}
            <Rows wide>
              {#each data.attacks as { name, damage, notes }, at (at)}
                <ListRow {name} value={damage} unit="damage" lines={[[{ text: notes }]]} />
              {/each}
            </Rows>
          </More>
        {/if}
      </Part>
    {/if}
    {#if data.drops.length > 0}
      <Part id="drops" title="Drops" isMinor>
        {#if isUneven}<p>Not every {data.name} drops these.</p>{/if}
        <Rows>
          {#each data.drops as { name, href, icon, amount, chance } (name)}
            <ListRow
              {name}
              {href}
              icon={icon ?? ""}
              many={amount}
              value={chance ?? (isUneven ? undefined : "Not always")}
            />
          {/each}
        </Rows>
      </Part>
    {/if}
    <Part id="homes" title="Places" isMinor>
      <Homes homes={data.homes} most={MOST} {chosen} onShow={show} said={data.unconfirmed} />
    </Part>
    {#if data.quests.length > 0}
      <Part id="quests" title={data.quests.length === 1 ? "Quest" : "Quests"} isMinor>
        <Rows>
          {#each data.quests as { name, href, text } (href)}
            <ListRow {name} {href} lines={[[{ text }]]} />
          {/each}
        </Rows>
      </Part>
    {/if}
    {#if data.callers.length > 0}
      <Part id="callers" title="Spells that summon it" isMinor>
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
</CastPage>

<style>
  ul {
    display: grid;
    gap: var(--space-2);
    max-width: 44rem;
  }
</style>
