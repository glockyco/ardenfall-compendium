<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import WorldMap from "#lib/full/WorldMap.svelte";

  const { data } = $props();
</script>

<Head
  title="Map of Ardenfall"
  description="Places, quests, shops and travel in Ardenfall on one map."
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
