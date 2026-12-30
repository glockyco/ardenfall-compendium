<script lang="ts">
  import type { PageData } from "../../routes/(full)/factions/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import ChangeRows from "./ChangeRows.svelte";
  import Face from "./Face.svelte";
  import ListRow from "./ListRow.svelte";
  import Members from "./Members.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import ReputationSteps from "./ReputationSteps.svelte";
  import Rows from "./Rows.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: PageData } = $props();
</script>

<Head
  title={titled(`${data.name} reputation`)}
  description="Quests, replies and other actions that raise or lower your reputation with {data.name} in {game}."
  path="/factions/{data.address}"
/>

<Scene
  picture={data.scene?.picture}
  position="50% {50 + 100 * (data.scene?.picture.sky ?? 0)}%"
  alt={data.scene?.place ?? ""}
>
  <Title name={data.name} emblem={data.icon}>
    {#snippet kind()}<span><Pieces pieces={data.kind} /></span>{/snippet}
  </Title>
</Scene>

{#snippet top()}
  {#if data.about.length > 0 || data.namedBy.length > 0}
    <Part id="about" title="Background">
      {#each data.about as { text, by }, at (at)}
        <p class="said"><Pieces pieces={text} /> <small>(<Pieces pieces={by} />)</small></p>
      {/each}
      {#if data.namedBy.length > 0}
        <p class="named">Named in: <Pieces pieces={data.namedBy} /></p>
      {/if}
    </Part>
  {/if}
  {#if data.gains.length + data.merchants.length > 0}{@render benefits()}{/if}
{/snippet}
{#snippet benefits()}
  <Part id="gains" title="Benefits">
    {#if data.gains.length > 0}<ReputationSteps steps={data.gains} />{/if}
    {#if data.merchants.length > 0}
      <p>
        A better reputation lowers the prices of
        {data.merchants.length === 1 ? "this merchant" : "these merchants"}.
      </p>
      <Rows>
        {#each data.merchants as { name, href, picture } (href)}
          <ListRow {name} {href}>
            {#snippet mark()}<Face {picture} />{/snippet}
          </ListRow>
        {/each}
      </Rows>
    {/if}
  </Part>
{/snippet}
{#snippet harm()}
  {#if data.lowers.length > 0}
    <Part id="lowers" title="Reputation losses"><ChangeRows changes={data.lowers} /></Part>
  {/if}
  {#if data.losses.length > 0}
    <Part id="losses" title="Penalties"><ReputationSteps steps={data.losses} /></Part>
  {/if}
{/snippet}

{#snippet members()}<Members members={data.members} />{/snippet}

<Page
  above={data.about.length + data.namedBy.length + data.gains.length + data.merchants.length > 0
    ? top
    : undefined}
  side={data.lowers.length + data.losses.length > 0 ? harm : undefined}
  below={members}
>
  <Part id="raises" title="Reputation gains">
    <ChangeRows changes={data.raises} />
    {#if data.reach}<p>{data.reach}</p>{/if}
  </Part>
</Page>

<style>
  .said,
  .named {
    max-width: var(--reading);
  }
  .said + .said {
    margin-top: var(--space-2);
  }
  small,
  .named {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .named {
    margin-top: var(--space-3);
  }
</style>
