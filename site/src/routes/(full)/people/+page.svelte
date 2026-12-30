<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, isDemo, titled } from "#lib/build.ts";
  import CastList from "#lib/full/CastList.svelte";
  import Opening from "#lib/full/Opening.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("People")}
  description="The people of {game}: where to find them, what they sell and which quests they give."
  path="/people"
/>
<CastList
  title="People"
  shelves={data.shelves}
  kinds={data.kinds}
  regions={data.regions}
  noun={["person", "people"]}
  isRows
>
  {#if !isDemo}
    <Opening><p>Many of them belong to a <a href="/factions">faction</a>.</p></Opening>
  {/if}
</CastList>
