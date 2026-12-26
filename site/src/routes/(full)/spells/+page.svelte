<script lang="ts">
  import SpellList from "#lib/full/SpellList.svelte";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";

  const { data } = $props();
</script>

<Head
  title={titled("Spells")}
  description="Spells in {game} by school of magic, with their effects and sources."
  path="/spells"
/>
<SpellList schools={data.schools} first={data.first} />
