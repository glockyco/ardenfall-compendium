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
  import Title from "./Title.svelte";

  /** A small dictionary: each word with what it means and a line in which someone says it. */
  const { data }: { data: Glossary } = $props();
  const { greeting, groups } = $derived(data);
  type Word = Glossary["groups"][number]["words"][number];
  const isSaid = ({ quotes, lore }: Word) => quotes.length + lore.length > 0;
</script>

<Head
  title={titled("Language")}
  description="What the words of {game} mean, such as viasha, Otsoboro and Zin Greshi, and who says them."
  path="/words"
/>

{#snippet kind()}<span>Part of the <a href="/lore">lore of Ardenfall</a></span>{/snippet}
{#snippet above()}
  <div class="top">
    <div>
      <Title name="Language" {kind} />
      <Opening>
        <p>Hover over a colored word in a conversation to see what it means.</p>
      </Opening>
    </div>
    {#if greeting}<Greeting {greeting} />{/if}
  </div>
{/snippet}

{#snippet word({
  name,
  href,
  language,
  emblem,
}: Pick<Word, "name" | "href" | "language" | "emblem">)}
  <span class="word">
    {#if emblem}<img class="emblem" src={emblem} alt="" />{/if}
    {#if href}<a {href}>{name}</a>{:else}{name}{/if}
    {#if language}<small style:color="var({language.tone})">{language.name}</small>{/if}
  </span>
{/snippet}

<Page {above} parts={groups}>
  {#each groups as { id, title, words } (id)}
    {@const unsaid = words.filter((word) => !isSaid(word))}
    <Part {id} {title}>
      <dl>
        {#each words.filter(isSaid) as { id: own, name, href, language, meaning, scene, emblem, quotes, lore } (own)}
          <div id={own}>
            <dt>
              {@render word({ name, href, language, emblem })}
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
            <dd class="said">
              {#each quotes as { text, by, face } (by.href)}
                <blockquote>
                  {#if face}<Face picture={face} />{/if}
                  <p>
                    "<Pieces pieces={text} />" <cite><a href={by.href}>{by.name}</a></cite>
                  </p>
                </blockquote>
              {/each}
              {#each lore as one (one.href)}<LoreNote {...one} />{/each}
            </dd>
          </div>
        {/each}
      </dl>
      {#if unsaid.length > 0}
        <dl class="brief">
          {#each unsaid as { id: own, meaning, ...one } (own)}
            <div id={own}>
              <dt>{@render word(one)}</dt>
              <dd class="meaning">{meaning}</dd>
            </div>
          {/each}
        </dl>
      {/if}
    </Part>
  {/each}
</Page>

<style>
  .top {
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  @media (min-width: 62.01rem) {
    .top {
      grid-template-columns: 5fr 7fr;
      align-items: start;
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
  /* Words that nobody says have no third column, so they share a line in the same columns. */
  @media (min-width: 40.01rem) {
    .brief {
      display: grid;
      grid-template-columns: minmax(0, 3fr) minmax(0, 4fr) minmax(0, 5fr);
      column-gap: var(--space-5);
      border-top: 1px solid var(--line);
    }
    .brief > div {
      grid-template-columns: minmax(0, 1fr);
      align-content: start;
      border-top: 0;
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
