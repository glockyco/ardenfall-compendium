<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Cards from "#lib/full/Cards.svelte";
  import Page from "#lib/full/Page.svelte";
  import Part from "#lib/full/Part.svelte";
  import Title from "#lib/full/Title.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("Quests")}
  description="All quests in {game} by the region where they start, with who starts them."
  path="/quests"
/>
<Page>
  <Title name="Quests" />
  {#each data.shelves as { id, title, cards } (id)}
    <Part {id} {title}><Cards items={cards} isSlim /></Part>
  {/each}
</Page>
