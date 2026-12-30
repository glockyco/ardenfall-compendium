<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { described, game, titled } from "#lib/build.ts";
  import ChangeRows from "../ChangeRows.svelte";
  import type { OneFaction } from "../onefaction.server.ts";
  import ListRow from "../ListRow.svelte";
  import Members from "../Members.svelte";
  import Opening from "../Opening.svelte";
  import OpinionShares from "../OpinionShares.svelte";
  import Page from "../Page.svelte";
  import Part from "../Part.svelte";
  import Rows from "../Rows.svelte";
  import Scene from "../Scene.svelte";
  import Standings from "../Standings.svelte";
  import Title from "../Title.svelte";
  import WornSets from "../WornSets.svelte";

  /** The page of all factions where there is only one: what its people think of a player, and what changes that. */
  const { data }: { data: OneFaction } = $props();
</script>

<Head
  title={titled("Factions")}
  description={described(
    `${data.name} is the only faction. Your reputation with it changes prices and whether its people help you.`,
  )}
  path="/factions"
/>
<Scene picture={data.scene?.picture} alt={data.scene?.place ?? ""}>
  <Title name="Factions" emblem={data.icon} />
</Scene>

<Page>
  {#snippet above()}
    <Opening>
      <p>
        {#if data.home}<a href={data.home.href}>{data.name}</a>{:else}{data.name}{/if} is the only faction
        in {game}. You can't join it.
      </p>
    </Opening>
    <Part id="levels" title="Reputation"><Standings steps={data.steps} start={data.start} /></Part>
  {/snippet}
  <Part id="quests" title="Reputation from quests">
    <ChangeRows changes={data.changes} />
    <Part level="h3" title={data.quest.name} href={data.quest.href}>
      <Rows>
        {#each data.quest.endings as { name, href, points } (name)}
          <ListRow {name} {href} value={points} />
        {/each}
      </Rows>
    </Part>
    {#if data.reach}<p class="reach">{data.reach}</p>{/if}
  </Part>
  {#snippet side()}
    <Part id="people" title="People's opinion of you">
      <OpinionShares shares={data.opinions.shares} />
      {#if data.opinions.sets.length > 0}
        <Part id="clothes" title="Clothes" level="h3">
          <WornSets sets={data.opinions.sets} />
        </Part>
      {/if}
    </Part>
  {/snippet}
  {#snippet below()}<Members members={data.members} />{/snippet}
</Page>

<style>
  p {
    max-width: 42rem;
  }
  .reach {
    margin-block: var(--space-3);
  }
</style>
