<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import { enchantmentsPath } from "#lib/full/enchantments.ts";
  import Cards from "#lib/full/Cards.svelte";
  import Page from "#lib/full/Page.svelte";
  import Title from "#lib/full/Title.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("Items")}
  description="Look up any item in {game}: weapons, armor, potions, books and more, and where to get them."
  path="/items"
/>

<Page>
  <Title name="Items" />
  <p><a href={enchantmentsPath}>All enchantments</a></p>
  <div class="kinds"><Cards items={data.kinds} heading="h2" isSlim /></div>
</Page>

<style>
  p {
    margin-top: var(--space-3);
  }
  .kinds {
    margin-top: var(--space-5);
  }
</style>
