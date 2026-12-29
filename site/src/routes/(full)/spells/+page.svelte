<script lang="ts">
  import SpellList from "#lib/full/SpellList.svelte";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";

  const { data } = $props();
</script>

<Head
  title={titled("Spells")}
  description="The spells of {game}: what they do and where to get a staff, scroll or slate for them."
  path="/spells"
/>
<SpellList schools={data.schools} first={data.first} />
