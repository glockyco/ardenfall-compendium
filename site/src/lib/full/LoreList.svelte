<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import type { Greeting as Line, loreWords } from "./glossary.server.ts";
  import Greeting from "./Greeting.svelte";
  import { typeset } from "./links.ts";
  import type { loreList } from "./lore.server.ts";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Title from "./Title.svelte";

  /** The questions about the world, and the books that belong together. */
  const {
    data,
  }: {
    data: ReturnType<typeof loreList> & {
      greeting: Line | undefined;
      words: ReturnType<typeof loreWords>;
    };
  } = $props();
  const { post } = $derived(data);
</script>

<Head title={titled("Lore")} description={data.description} path="/lore" />

{#snippet above()}
  <div class="top">
    <div>
      <Title name="Lore" />
    </div>
    <div class="quote">
      <p class="spoken">"{typeset([{ text: post.quote }])[0]!.text}"</p>
      <p class="by">{post.title}, <a href={post.href}>{post.site}, {post.date}</a></p>
    </div>
  </div>
{/snippet}
<Page {above}>
  {#each data.groups as { id, title, cards } (id)}
    <Part {id} {title}><Cards items={cards} isLarge /></Part>
  {/each}
  <Part title="Related books">
    <ul>
      {#each data.books as { books, text } (text)}
        <li>
          <p>{text}</p>
          {#each books as { name, href, look } (href)}
            <a {href}>
              {#if look}
                <img src={look.src} srcset={look.srcset} sizes="4rem" alt="" loading="lazy" />
              {/if}
              <span>{name}</span>
            </a>
          {/each}
        </li>
      {/each}
    </ul>
  </Part>
  <Part id="words" title="Words and languages" href="/words">
    <div class="words">
      {#if data.greeting}<Greeting greeting={data.greeting} />{/if}
      <dl>
        {#each data.words as { name, href, meaning } (href)}
          <div>
            <dt><a {href}>{name}</a></dt>
            <dd>{meaning}</dd>
          </div>
        {/each}
      </dl>
    </div>
  </Part>
</Page>

<style>
  .words {
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: var(--space-3) var(--space-5);
    margin: 0;
  }
  dt {
    font: 700 var(--title-3) / 1.1 var(--display);
  }
  dd {
    margin: 0;
    line-height: 1.3;
  }
  .top {
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  .quote p {
    margin: 0;
    font: 700 var(--title-3) / 1.3 var(--display);
  }
  .quote .by {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font: inherit;
    font-size: var(--text-small);
  }
  li {
    display: grid;
    gap: var(--space-2) var(--space-5);
    padding-block: var(--space-2);
    border-top: 1px solid var(--line);
  }
  li p {
    margin: 0;
    color: var(--ink-soft);
  }
  li a {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 4rem;
    font-weight: 800;
  }
  img {
    flex: none;
    width: 3.5rem;
    height: 3.5rem;
    object-fit: contain;
  }
  @media (min-width: 62.01rem) {
    .top,
    .words {
      grid-template-columns: 5fr 7fr;
      align-items: start;
    }
    .words {
      align-items: center;
    }
    li {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      align-items: center;
    }
  }
</style>
