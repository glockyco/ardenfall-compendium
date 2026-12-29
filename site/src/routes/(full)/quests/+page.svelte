<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Cards from "#lib/full/Cards.svelte";
  import Groups from "#lib/full/Groups.svelte";
  import Page from "#lib/full/Page.svelte";
  import Title from "#lib/full/Title.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("Quests")}
  description="All quests in {game}: where they start, how to solve them and how they can end."
  path="/quests"
/>
<Page>
  <Title name="Quests" />
  <div class="everything">
    {#if data.few}
      <Cards items={data.few} heading="h2" isLarge />
    {:else}
      <Groups groups={data.shelves} />
    {/if}
  </div>
</Page>

<style>
  .everything {
    margin-top: var(--space-4);
  }
</style>
