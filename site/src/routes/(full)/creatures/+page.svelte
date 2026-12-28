<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import CastList from "#lib/full/CastList.svelte";
  import { namesOn } from "#lib/full/castlist.ts";
  import { someOf } from "#lib/full/words.ts";

  const { data } = $props();
</script>

<Head
  title={titled("Creatures")}
  description="Creatures in {game}: {someOf(namesOn(data.shelves))}."
  path="/creatures"
/>
<CastList title="Creatures" shelves={data.shelves} noun={["creature", "creatures"]} isPicked />
