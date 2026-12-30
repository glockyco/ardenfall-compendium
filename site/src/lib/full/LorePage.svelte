<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import type { LoreView } from "./lore.ts";
  import LoreTexts from "./LoreTexts.svelte";
  import More from "./More.svelte";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";

  /** A question about the world, with everyone who answers it. */
  const { data }: { data: LoreView } = $props();
  const { about, exchanges, post, spoilers, next } = $derived(data);
</script>

<Head title={titled(data.title)} description={data.description} path="/lore/{data.address}" />

{#snippet kind()}<span>Lore of <a href={about.href}>{about.name}</a></span>{/snippet}
<Scene picture={data.picture} isLow position="50% {50 + 100 * (data.picture.sky ?? 0)}%" alt="">
  <Title name={data.title} {kind} />
</Scene>

{#snippet above()}<Opening pieces={data.intro} />{/snippet}
<Page above={data.intro.length > 0 ? above : undefined}>
  <LoreTexts {exchanges} {post} />
  {#if spoilers.length > 0}
    <Part id="spoilers" title="Spoilers">
      {#each spoilers as { title, quest, ...texts } (title)}
        <More {title} note={quest.name}>
          <p><a href={quest.href}>Open the quest</a></p>
          <div class="after"><LoreTexts {...texts} level="h3" /></div>
        </More>
      {/each}
    </Part>
  {/if}
  <Part id="next" title="More questions" href="/lore"><Cards items={next} isLarge /></Part>
</Page>

<style>
  .after {
    padding-block: var(--space-3);
  }
</style>
