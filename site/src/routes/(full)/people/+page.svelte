<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, isDemo, titled } from "#lib/build.ts";
  import CastList from "#lib/full/CastList.svelte";
  import { namesOn } from "#lib/full/castlist.ts";
  import Opening from "#lib/full/Opening.svelte";
  import { someOf } from "#lib/full/words.ts";

  const { data } = $props();
</script>

<Head
  title={titled("People")}
  description="People in {game}: {someOf(namesOn(data.shelves))}."
  path="/people"
/>
<CastList title="People" shelves={data.shelves} noun={["person", "people"]} isPicked isMixed>
  {#if !isDemo}
    <Opening><p>Many of them belong to a <a href="/factions">faction</a>.</p></Opening>
  {/if}
</CastList>
