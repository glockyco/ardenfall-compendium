<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import CastList from "#lib/full/CastList.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("Creatures")}
  description="Creatures in {game} with their levels, strength and drops."
  path="/creatures"
/>
<CastList title="Creatures" shelves={data.shelves} noun={["creature", "creatures"]} isPicked />
