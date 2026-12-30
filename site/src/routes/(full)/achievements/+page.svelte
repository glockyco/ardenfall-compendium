<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import AwardsPage from "#lib/full/AwardsPage.svelte";
  import { inOne } from "#lib/full/links.ts";
  import Medals from "#lib/full/Medals.svelte";
  import Opening from "#lib/full/Opening.svelte";
  import Title from "#lib/full/Title.svelte";
  import Walk from "#lib/full/Walk.svelte";

  const { data } = $props();
</script>

{#if data.full}
  <AwardsPage data={data.full} />
{:else if data.demo}
  {@const { listPath, opening, medals, way, names } = data.demo}
  <Head
    title={titled("Achievements")}
    description="How to get every achievement in {game}."
    path={listPath}
  />
  {#snippet above()}
    <header>
      <Title name="Achievements" />
      <Opening pieces={inOne(opening)} />
    </header>
    <Medals {medals} />
  {/snippet}
  <Walk {way} {names} title="All achievements with one character" {above} />
{/if}
