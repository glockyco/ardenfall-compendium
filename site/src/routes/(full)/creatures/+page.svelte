<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import CastList from "#lib/full/CastList.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("Creatures")}
  description="The creatures of {game}: where they live, how strong they are and what they drop."
  path="/creatures"
/>
<CastList
  title="Creatures"
  shelves={data.shelves}
  kinds={data.kinds}
  regions={data.regions}
  noun={["creature", "creatures"]}
/>
