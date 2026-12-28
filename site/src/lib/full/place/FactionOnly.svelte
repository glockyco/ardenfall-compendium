<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { described, game, titled } from "#lib/build.ts";
  import { ruleLink } from "../statlinks.ts";
  import ChangeRows from "../ChangeRows.svelte";
  import type { OneFaction } from "../onefaction.server.ts";
  import ListRow from "../ListRow.svelte";
  import Members from "../Members.svelte";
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
        in {game}. You can't join it, but its people treat you better or worse depending on your
        reputation.
      </p>
    </Opening>
    <Part id="levels" title="Reputation"><Standings steps={data.steps} start={data.start} /></Part>
  {/snippet}
  <Part id="raises" title="Reputation gains">
    <ChangeRows changes={data.raises} />
    {#if data.reach}<p class="reach">{data.reach}</p>{/if}
    <More title="Reputation by ending">
      <Rows>
        {#each data.endings as { name, href, points, step } (name)}
          <ListRow {name} {href} value={points} lines={[[{ text: `From 0 to ${step}` }]]} />
        {/each}
      </Rows>
    </More>
  </Part>
  {#snippet side()}
    <Part id="lowers" title="Reputation losses"><ChangeRows changes={data.lowers} /></Part>
  {/snippet}
  {#snippet below()}
    <Members members={data.members} />
    <Part id="people" title="Personal relationships">
      <p>
        <Pieces
          pieces={[
            {
              text: "What each person thinks of you also depends on your Charisma, your clothes and how you have treated them. A ",
            },
            ruleLink("crime", "bounty"),
            {
              text: " doesn't change your reputation, but the people who see it will like you less.",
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
  .reach {
    margin-block: var(--space-3);
  }
  p + :global(div) {
    margin-top: var(--space-3);
  }
</style>
