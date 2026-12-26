<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import CastList from "#lib/full/CastList.svelte";
  import Opening from "#lib/full/Opening.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("People")}
  description="Merchants, quest givers and other people in {game}, and where they are."
  path="/people"
/>
<CastList title="People" shelves={data.shelves} noun={["person", "people"]} isPicked isMixed>
  <Opening><p>Many of them belong to one of the <a href="/factions">factions</a>.</p></Opening>
</CastList>
