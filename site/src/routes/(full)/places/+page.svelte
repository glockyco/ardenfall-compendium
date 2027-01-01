<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import CastList from "#lib/full/CastList.svelte";
  import RowList from "#lib/full/RowList.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("Places")}
  description="Settlements, ruins, caves and dungeons in {game}, by region."
  path="/places"
/>
{#snippet closed()}<RowList rows={data.closed} />{/snippet}
<CastList
  title="Places"
  shelves={data.shelves}
  noun={["place", "places"]}
  last={data.closed.length > 0
    ? { id: "closed", title: "Closed in this version", content: closed }
    : undefined}
/>
