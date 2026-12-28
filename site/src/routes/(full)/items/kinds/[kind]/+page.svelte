<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Chips from "#lib/full/Chips.svelte";
  import ItemList from "#lib/full/ItemList.svelte";
  import Page from "#lib/full/Page.svelte";
  import Pieces from "#lib/full/Pieces.svelte";
  import Title from "#lib/full/Title.svelte";
  import { listUrl } from "#lib/full/kinds.ts";
  import { someOf } from "#lib/full/words.ts";

  const { data } = $props();
  const sure = $derived(data.listing.rows.flatMap(({ name, source }) => (source ? [name] : [])));
</script>

<Head
  title={titled(data.title)}
  description="{data.title} in {game}: {someOf(sure)}."
  path="/items/kinds/{data.id}"
/>

<Page>
  <Title name={data.title} />
  <Chips
    label="Kinds of items"
    chips={data.kinds.map((kind) => ({
      href: listUrl(kind),
      title: kind.title,
      isCurrent: kind.id === data.id,
    }))}
  />
  {#if data.note.length > 0}<p><Pieces pieces={data.note} /></p>{/if}
  <ItemList listing={data.listing} label={data.title} />
</Page>

<style>
  p {
    margin-top: var(--space-3);
  }
</style>
