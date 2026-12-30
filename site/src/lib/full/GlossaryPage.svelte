<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Face from "./Face.svelte";
  import type { Glossary } from "./glossary.server.ts";
  import LoreNote from "./LoreNote.svelte";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Title from "./Title.svelte";

  /** A small dictionary: each word with what it means and a line in which someone says it. */
  const { data }: { data: Glossary } = $props();
  const { greeting, groups } = $derived(data);
  /** The comma or the full stop that belongs to a word of the greeting. */
  const after = (at: number) => {
    const next = greeting?.words[at + 1];
    return next && !next.href ? next.text.trimEnd() : "";
  };
</script>

<Head
  title={titled("Words and languages")}
  description="What the words of {game} mean, such as viasha, Otsoboro and Zin Greshi, and who says them."
  path="/words"
/>

{#snippet above()}
  <div class="top">
    <div>
      <Title name="Words" />
      <Opening>
        <p>Hover over a colored word in a conversation to see what it means.</p>
      </Opening>
    </div>
    {#if greeting}
      <div class="greeting">
        {#if greeting.figure}
          <div class="figure sun">
            <img
              src={greeting.figure.src}
              srcset={greeting.figure.srcset}
              sizes="(max-width: 40rem) 8rem, 15rem"
              alt=""
            />
          </div>
        {/if}
        <div>
          <blockquote>
            {#each greeting.words as { text, meaning, href }, at (at)}
              {#if href}<a {href}>{text}{after(at)}<small>{meaning}</small></a>{/if}
            {/each}
          </blockquote>
          <p class="by"><a href={greeting.by.href}>{greeting.by.name}</a></p>
        </div>
      </div>
    {/if}
  </div>
{/snippet}

<Page {above} parts={groups}>
  {#each groups as { id, title, words } (id)}
    <Part {id} {title}>
      <dl class:views={words.some(({ scene }) => scene)}>
        {#each words as { id: own, name, href, language, meaning, scene, emblem, quotes, lore } (own)}
          <div id={own} class:pictured={scene}>
            {#if scene}
              <img
                class="scene"
                src={scene.src}
                srcset={scene.srcset}
                sizes="(max-width: 40rem) 92vw, 28rem"
                alt=""
                loading="lazy"
                style:object-position="50% {50 + 60 * (scene.sky ?? 0)}%"
              />
            {/if}
            <dt>
              {#if emblem}<img class="emblem" src={emblem} alt="" />{/if}
              {#if href}<a {href}>{name}</a>{:else}{name}{/if}
              {#if language}<small style:color="var({language.tone})">{language.name}</small>{/if}
            </dt>
            <dd>
              <p class="meaning">{meaning}</p>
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
  .greeting {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin: 0;
  }
  .figure {
    --sun: var(--sun-person);
    position: relative;
    flex: none;
    width: clamp(8rem, 20vw, 15rem);
    aspect-ratio: 1 / 1.1;
    overflow: hidden;
    border-radius: 0 0 999px 999px;
  }
  .figure::before {
    bottom: 0;
    left: 0;
    width: 100%;
  }
  .figure img {
    position: relative;
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: 50% 100%;
    scale: 1.1;
    transform-origin: 50% 100%;
  }
  /* Each word stands above what it means, as in a textbook. */
  .greeting blockquote {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0;
  }
  blockquote > a {
    color: var(--ink);
    font: 700 var(--title-2) / 1 var(--display);
    text-decoration: none;
  }
  blockquote > a:hover {
    color: var(--beam);
  }
  blockquote > a small {
    display: block;
    margin-top: var(--space-1);
    color: var(--tone-plant);
    font:
      400 var(--text-lead) / 1.2 "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
  .by {
    margin-top: var(--space-3);
    font-size: var(--text-small);
  }
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
    gap: var(--space-4) var(--space-5);
    margin: 0;
  }
  dt {
    font: 700 var(--title-3) / 1.1 var(--display);
  }
  dt small {
    font:
      800 var(--text-small) "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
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
    aspect-ratio: 2;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  dt {
    margin-bottom: var(--space-0);
  }
  .meaning {
    line-height: 1.3;
  }
  .scene + dt {
    margin-top: var(--space-2);
  }
  dd blockquote {
    margin: var(--space-2) 0 0;
    align-items: center;
    color: var(--ink-soft);
    line-height: 1.3;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-2);
  }
</style>
