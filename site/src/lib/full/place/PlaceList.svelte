<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Cards from "../Cards.svelte";
  import type { CardItem } from "../cards.ts";
  import Page from "../Page.svelte";
  import Title from "../Title.svelte";
  import { someOf } from "../words.ts";

  /** A few places in the order in which a player gets there. */
  const { items }: { items: readonly CardItem[] } = $props();
</script>

<Head
  title={titled("Places")}
  description="Places in {game}: {someOf(items.map(({ name }) => name))}."
  path="/places"
/>
<Page>
  <Title name="Places" />
  <div><Cards {items} isLarge heading="h2" /></div>
</Page>

<style>
  div {
    margin-top: var(--space-4);
  }
</style>
