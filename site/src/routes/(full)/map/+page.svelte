<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import WorldMap from "#lib/full/WorldMap.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("Interactive map")}
  description="An interactive map of {game} with quests, shops, creatures, items and places."
  path="/map"
/>
<h1>Map</h1>
<WorldMap map={data.world} regions={data.regions} rows={data.rows} present={data.present} />

<style>
  h1 {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
