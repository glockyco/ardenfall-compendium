<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Chips from "#lib/full/Chips.svelte";
  import ItemList from "#lib/full/ItemList.svelte";
  import Page from "#lib/full/Page.svelte";
  import Pieces from "#lib/full/Pieces.svelte";
  import Title from "#lib/full/Title.svelte";
  import { listUrl } from "#lib/full/kinds.ts";

  const { data } = $props();
</script>

<Head
  title={titled(data.title)}
  description="{data.title} in {game}, with all numbers and sources."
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
  {#key data.id}<ItemList listing={data.listing} label={data.title} />{/key}
</Page>

<style>
  p {
    margin-top: var(--space-3);
  }
</style>
