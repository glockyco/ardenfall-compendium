<script lang="ts">
  import SpellList from "#lib/full/SpellList.svelte";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import { someOf } from "#lib/full/words.ts";

  const { data } = $props();
  const sure = $derived(data.schools.flatMap((school) => school.sure.map(({ name }) => name)));
</script>

<Head title={titled("Spells")} description="Spells in {game}: {someOf(sure)}." path="/spells" />
<SpellList schools={data.schools} first={data.first} />
