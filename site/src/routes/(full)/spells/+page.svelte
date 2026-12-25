<script lang="ts">
  import SpellList from "#lib/full/SpellList.svelte";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";

  const { data } = $props();
</script>

<Head
  title={titled("Spells")}
  description="The spells of {game} by kind of magic, what each one does and what casts it."
  path="/spells"
/>
<SpellList schools={data.schools} />
