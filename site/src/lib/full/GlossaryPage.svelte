<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Face from "./Face.svelte";
  import type { Glossary } from "./glossary.server.ts";
  import Greeting from "./Greeting.svelte";
  import LoreNote from "./LoreNote.svelte";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";

  /** A small dictionary: each word with what it means and a line in which someone says it. */
  const { data }: { data: Glossary } = $props();
  const { greeting, groups } = $derived(data);
</script>

<Head
  title={titled("Language")}
  description="What the words of {game} mean, such as viasha, Otsoboro and Zin Greshi, and who says them."
  path="/words"
/>

{#snippet kind()}<span>Part of the <a href="/lore">lore of Ardenfall</a></span>{/snippet}
<Scene picture={greeting?.view} position="50% 45%" alt={greeting?.by.name ?? ""}>
  <div class="header">
    <div><Title name="Language" {kind} /></div>
    {#if greeting}<Greeting {greeting} isOnPicture />{/if}
  </div>
</Scene>

{#snippet above()}
  <Opening><p>Hover over a colored word in a conversation to see what it means.</p></Opening>
{/snippet}

<Page {above} parts={groups}>
  {#each groups as { id, title, words } (id)}
    <Part {id} {title}>
      <dl>
        {#each words as { id: own, name, href, language, meaning, scene, emblem, quotes, lore } (own)}
          <div id={own}>
            <dt>
              <span class="word">
                {#if emblem}<img class="emblem" src={emblem} alt="" />{/if}
                {#if href}<a {href}>{name}</a>{:else}{name}{/if}
                {#if language}<small style:color="var({language.tone})">{language.name}</small>{/if}
              </span>
              {#if scene}
                <img
                  class="scene"
                  src={scene.src}
                  srcset={scene.srcset}
                  sizes="(max-width: 40rem) 92vw, 20rem"
                  alt=""
                  loading="lazy"
                  style:object-position="50% {50 + 60 * (scene.sky ?? 0)}%"
                />
              {/if}
            </dt>
            <dd class="meaning">{meaning}</dd>
            {#if quotes.length + lore.length > 0}<dd class="said">
                {#each quotes as { text, by, face } (by.href)}
                  <blockquote>
                    {#if face}<Face picture={face} />{/if}
                    <p>
                      "<Pieces pieces={text} />" <cite><a href={by.href}>{by.name}</a></cite>
                    </p>
                  </blockquote>
                {/each}
                {#each lore as one (one.href)}<LoreNote {...one} />{/each}
              </dd>{/if}
          </div>
        {/each}
      </dl>
    </Part>
  {/each}
</Page>

<style>
  .header {
    display: grid;
    gap: var(--space-3) var(--space-5);
  }
  @media (min-width: 40.01rem) {
    .header {
      grid-template-columns: auto auto;
      align-items: end;
      justify-content: space-between;
    }
  }
  dl {
    margin: 0;
  }
  dl > div {
    display: grid;
    gap: var(--space-1) var(--space-5);
    padding-block: var(--space-2);
    border-top: 1px solid var(--line);
  }
  /* A dictionary: the word, what it means and who says it, each at the same height down the page. */
  @media (min-width: 40.01rem) {
    dl > div {
      grid-template-columns: minmax(0, 3fr) minmax(0, 4fr) minmax(0, 5fr);
      align-items: start;
    }
  }
  .word {
    display: block;
    font: var(--font-group);
  }
  .word small {
    font: var(--font-label);
    white-space: nowrap;
  }
  dd {
    margin: 0;
  }
  .emblem {
    display: inline-block;
    width: 2rem;
    height: 2rem;
    vertical-align: middle;
  }
  .scene {
    width: 100%;
    margin-top: var(--space-2);
    aspect-ratio: 2;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  .meaning {
    font: var(--font-text);
  }
  .said {
    display: grid;
    gap: var(--space-2);
  }
  blockquote {
    display: grid;
    grid-template-columns: 2.75rem minmax(0, 1fr);
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  blockquote p {
    grid-column: 2;
  }
</style>
