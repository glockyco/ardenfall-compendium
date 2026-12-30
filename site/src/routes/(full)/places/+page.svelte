<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import CastList from "#lib/full/CastList.svelte";
  import Part from "#lib/full/Part.svelte";
  import PlaceList from "#lib/full/place/PlaceList.svelte";
  import RowList from "#lib/full/RowList.svelte";

  const { data } = $props();
</script>

{#if data.ordered}<PlaceList items={data.ordered} />
{:else}
  <Head
    title={titled("Places")}
    description="Settlements, ruins, caves and dungeons in {game}, by region."
    path="/places"
  />
  <CastList title="Places" shelves={data.shelves} noun={["place", "places"]}>
    {#snippet after()}
      {#if data.closed.length > 0}
        <Part id="closed" title="Closed in this version"><RowList rows={data.closed} /></Part>
      {/if}
    {/snippet}
  </CastList>
{/if}
