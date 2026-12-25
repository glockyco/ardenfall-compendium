<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import CastList from "#lib/full/CastList.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("Places")}
  description="Settlements, ruins, caves and dungeons in {game}, by region."
  path="/places"
/>
<CastList title="Places" shelves={data.shelves} noun={["place", "places"]} />
