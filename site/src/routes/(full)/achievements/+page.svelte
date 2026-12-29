<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import { inOne } from "#lib/full/links.ts";
  import Medals from "#lib/full/Medals.svelte";
  import Opening from "#lib/full/Opening.svelte";
  import Title from "#lib/full/Title.svelte";
  import Walk from "#lib/full/Walk.svelte";

  const { data } = $props();
  const opening = $derived(inOne(data.opening));
</script>

<Head
  title={titled("Achievements")}
  description="How to get every achievement in {game}."
  path={data.listPath}
/>

{#snippet above()}
  <header>
    <Title name="Achievements" />
    <Opening pieces={opening} />
  </header>
  <Medals medals={data.medals} />
{/snippet}

<Walk way={data.way} names={data.names} title="All achievements with one character" {above} />
