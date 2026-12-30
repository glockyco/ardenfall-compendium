<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import type { Entry } from "./achievements.server.ts";
  import Banner from "./Banner.svelte";
  import Cards from "./Cards.svelte";
  import { inOne, textOf } from "./links.ts";
  import Medals from "./Medals.svelte";
  import Part from "./Part.svelte";
  import Walk from "./Walk.svelte";

  const { data }: { data: Entry } = $props();
</script>

<Head
  title={titled(`${data.name} achievement`)}
  description="{data.name} in {game}. {textOf(inOne(data.intro))}"
  path="{data.listPath}/{data.address}"
/>

{#snippet what()}<a href={data.listPath}>Achievement</a>{/snippet}
<Banner
  name={data.name}
  {what}
  opening={inOne(data.intro)}
  icon={data.icon}
  isRing
  isMedal
  scene={data.scene}
  glance={data.way.glance}
/>

{#snippet below()}
  {#if data.beasts.length > 0}
    <Part id="monsters" title="XP for each creature"><Cards items={data.beasts} isSlim /></Part>
  {/if}
  <Part id="all" title="All achievements">
    <Medals medals={data.all} isSmall current={data.address} />
  </Part>
{/snippet}

<Walk way={data.way} names={data.names} title="Walkthrough" {below} />
