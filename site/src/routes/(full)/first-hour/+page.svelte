<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Chips from "#lib/full/Chips.svelte";
  import { inOne, textOf } from "#lib/full/links.ts";
  import Opening from "#lib/full/Opening.svelte";
  import Part from "#lib/full/Part.svelte";
  import Scene from "#lib/full/Scene.svelte";
  import Title from "#lib/full/Title.svelte";
  import Walk from "#lib/full/Walk.svelte";
  import { firstHourPath } from "#lib/site.ts";

  const { data } = $props();
</script>

<Head
  title={titled(data.name)}
  description="Walkthrough for the start of {game}. {textOf(inOne(data.intro))}"
  path={firstHourPath}
/>

<Scene picture={data.scene} isLow position="50% {50 + 100 * (data.scene?.sky ?? 0)}%">
  <Title name={data.name}>{#snippet kind()}From the beach to Bisawa{/snippet}</Title>
</Scene>
{#snippet above()}<Opening pieces={inOne(data.intro)} />{/snippet}
{#snippet below()}
  <Part id="rules" title="Game Mechanics">
    <Chips label="Game Mechanics" chips={data.rules} />
  </Part>
{/snippet}
<Walk way={data.way} names={data.names} title="Walkthrough" {above} {below} />
