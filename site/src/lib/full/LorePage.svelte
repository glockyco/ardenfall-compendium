<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import { textOf } from "./links.ts";
  import type { LoreView } from "./lore.ts";
  import LorePost from "./LorePost.svelte";
  import LoreSides from "./LoreSides.svelte";
  import More from "./More.svelte";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";

  /** A question about the world, with everyone who answers it. */
  const { data }: { data: LoreView } = $props();
  const { sides, clues, post, after, next } = $derived(data);
</script>

<Head title={titled(data.title)} description={textOf(data.intro)} path="/lore/{data.address}" />

{#snippet kind()}<a href="/lore">Lore</a>{/snippet}
<Scene picture={data.picture} isLow alt="">
  <Title name={data.title} {kind} />
</Scene>

{#snippet above()}<Opening pieces={data.intro} />{/snippet}
<Page {above}>
  <LoreSides {sides} />
  {#if clues.length > 0 || post}
    <div class="more" class:both={clues.length > 0 && post}>
      {#if clues.length > 0}
        <div>
          <Part id="clues" title="Clues">
            <ul>
              {#each clues as pieces, at (at)}
                <li><Pieces {pieces} isRow /></li>
              {/each}
            </ul>
          </Part>
        </div>
      {/if}
      {#if post}
        <div>
          <Part id="studio" title="From the studio"><LorePost {...post} /></Part>
        </div>
      {/if}
    </div>
  {/if}
  {#each after as { quest, sides: later, clues: learned, post: own } (quest.href)}
    <Part title={quest.name} href={quest.href}>
      <More title="Show spoilers">
        <div class="after" class:both={later.length === 1 && (learned.length > 0 || own)}>
          <LoreSides sides={later} level="h3" />
          {#if learned.length > 0 || own}
            <div>
              {#if learned.length > 0}
                <Part title="Clues" level="h3">
                  <ul>
                    {#each learned as pieces, at (at)}
                      <li><Pieces {pieces} isRow /></li>
                    {/each}
                  </ul>
                </Part>
              {/if}
              {#if own}
                <Part title="From the studio" level="h3"><LorePost {...own} /></Part>
              {/if}
            </div>
          {/if}
        </div>
      </More>
    </Part>
  {/each}
  {#if next.length > 0}
    <Part id="next" title="More questions"><Cards items={next} isLarge /></Part>
  {/if}
</Page>

<style>
  .more {
    display: grid;
    gap: var(--space-5);
    margin-top: var(--space-part);
  }
  .more ul,
  .after ul {
    display: grid;
    gap: var(--space-3);
    max-width: var(--reading);
  }
  .after :global(.h3 + .h3) {
    margin-top: var(--space-4);
  }
  .after :global(.sides) {
    grid-template-columns: minmax(0, 1fr);
  }
  .after {
    display: grid;
    gap: var(--space-4) var(--space-5);
    padding-top: var(--space-3);
  }
  @media (min-width: 62.01rem) {
    .both {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
