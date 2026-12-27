<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { described, game, titled } from "#lib/build.ts";
  import ChangeRows from "../ChangeRows.svelte";
  import type { OneFaction } from "../onefaction.server.ts";
  import ListRow from "../ListRow.svelte";
  import More from "../More.svelte";
  import Opening from "../Opening.svelte";
  import Pieces from "../Pieces.svelte";
  import Page from "../Page.svelte";
  import Part from "../Part.svelte";
  import Rows from "../Rows.svelte";
  import Scene from "../Scene.svelte";
  import Standings from "../Standings.svelte";
  import Title from "../Title.svelte";

  /** The page of all factions where there is only one: what its people think of a player, and what changes that. */
  const { data }: { data: OneFaction } = $props();
</script>

<Head
  title={titled("Factions")}
  description={described(
    `${data.name} is the only faction. Your reputation with it changes prices and more.`,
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
  <Part id="raises" title="Reputation gains"><ChangeRows changes={data.raises} /></Part>
  {#snippet side()}
    <Part id="lowers" title="Reputation losses"><ChangeRows changes={data.lowers} /></Part>
    <More title="Reputation by ending">
      <Rows>
        {#each data.endings as { name, href, points, step } (name)}
          <ListRow {name} {href} value={points} lines={[[{ text: `From 0 to ${step}` }]]} />
        {/each}
      </Rows>
    </More>
  {/snippet}
  {#snippet below()}
    <Part id="people" title="Clothes and Charisma">
      <p>
        <Pieces
          pieces={[
            {
              text: "How much each person likes you also depends on your Charisma, your clothes and how you've treated them. A crime only matters to people who see it. It doesn't change your reputation.",
            },
          ]}
        />
      </p>
      <ChangeRows changes={data.clothes} />
    </Part>
  {/snippet}
</Page>

<style>
  p {
    max-width: 42rem;
  }
</style>
