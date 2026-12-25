<script lang="ts">
  import type { PageData } from "../../routes/(full)/factions/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import ChangeRows from "./ChangeRows.svelte";
  import Faces from "./Faces.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import ReputationSteps from "./ReputationSteps.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: PageData } = $props();
</script>

<Head
  title={titled(`${data.name} reputation`)}
  description="What a good reputation with {data.name} brings you in {game}, what raises it and what lowers it."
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

<Page>
  {#if data.gains.length + data.merchants.length > 0}
    <Part id="gains" title="What you get">
      {#if data.gains.length > 0}<ReputationSteps steps={data.gains} />{/if}
      {#if data.merchants.length > 0}
        <div class="merchants">
          <p>
            The better your reputation, the less
            {data.merchants.length === 1 ? "this merchant asks" : "these merchants ask"}.
          </p>
          <Faces faces={data.merchants} />
        </div>
      {/if}
    </Part>
  {/if}
  <div class="sides">
    <div>
      <Part id="raises" title="What raises it">
        <ChangeRows changes={data.raises} />
        {#if data.reach}<p class="reach">{data.reach}</p>{/if}
      </Part>
    </div>
    <div>
      {#if data.lowers.length > 0}
        <Part id="lowers" title="What lowers it"><ChangeRows changes={data.lowers} /></Part>
      {/if}
      {#if data.losses.length > 0}
        <Part id="losses" title="What you lose"><ReputationSteps steps={data.losses} /></Part>
      {/if}
    </div>
  </div>
</Page>

<style>
  :global(section) > .merchants:not(:nth-child(2)) {
    margin-top: var(--space-4);
  }
  .merchants > p {
    margin-bottom: var(--space-3);
  }
  /* What helps on one side and what hurts on the other. */
  .sides {
    display: grid;
    gap: var(--space-part) var(--space-6);
  }
  :global(section) + .sides {
    margin-top: var(--space-part);
  }
  .reach {
    margin-top: var(--space-2);
  }
  @media (min-width: 62.01rem) {
    .sides {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
