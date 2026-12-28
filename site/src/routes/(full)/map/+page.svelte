<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import WorldMap from "#lib/full/WorldMap.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("Interactive map")}
  description="Places, quests, shops, creatures and items of {game} on one map."
  path="/map"
/>
<h1>Map</h1>
<WorldMap map={data.world} regions={data.regions} rows={data.rows} counts={data.counts} />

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
