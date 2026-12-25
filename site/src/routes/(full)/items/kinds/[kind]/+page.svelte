<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Chips from "#lib/full/Chips.svelte";
  import ItemList from "#lib/full/ItemList.svelte";
  import Opening from "#lib/full/Opening.svelte";
  import Page from "#lib/full/Page.svelte";
  import Title from "#lib/full/Title.svelte";
  import { listUrl } from "#lib/full/kinds.ts";

  const { data } = $props();
</script>

<Head
  title={titled(data.title)}
  description="{data.title} in {game} and where to find them."
  path="/items/kinds/{data.id}"
/>

<Page>
  <Title name={data.title} />
  {#if data.note}<Opening><p>{data.note}</p></Opening>{/if}
  <Chips
    label="Kinds of items"
    chips={data.kinds.map((kind) => ({
      href: listUrl(kind),
      title: kind.title,
      isCurrent: kind.id === data.id,
    }))}
  />
  {#key data.id}<ItemList listing={data.listing} label={data.title} />{/key}
</Page>
