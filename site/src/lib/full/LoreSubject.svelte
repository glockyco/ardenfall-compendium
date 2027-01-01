<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { textOf } from "./links.ts";
  import type { LoreSubjectView } from "./lore.ts";
  import LoreRows from "./LoreRows.svelte";
  import LoreStory from "./LoreStory.svelte";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";

  /** A subject of the lore that has no other page, such as spirits. */
  const { data }: { data: LoreSubjectView } = $props();
  const { title, questions, story } = $derived(data);
</script>

<Head {title} description={textOf(data.intro)} path="/lore/{data.address}" />

{#snippet kind()}<span><a href="/lore">Lore</a></span>{/snippet}
<Scene picture={data.picture} isLow position="50% {data.focus}%" alt="">
  <Title name={title} {kind} />
</Scene>

{#snippet above()}<Opening pieces={data.intro} />{/snippet}
{#snippet beside()}
  <Part title="Questions" level="h3"><LoreRows notes={questions} /></Part>
{/snippet}
<Page {above}><LoreStory {...story} children={questions.length > 0 ? beside : undefined} /></Page>
