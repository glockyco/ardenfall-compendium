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
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
    gap: var(--space-3) var(--space-5);
    margin: 0;
  }
  dt {
    font: var(--font-group);
  }
  dd {
    margin: 0;
  }
  .top {
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  .quote p {
    margin: 0;
    font: var(--font-part);
  }
  .quote .by {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font: var(--font-small);
  }
  li {
    display: grid;
    gap: var(--space-2) var(--space-5);
    padding-block: var(--space-2);
    border-top: 1px solid var(--line);
  }
  /* The spaces of a part begin and end at its own rows. */
  li:first-child {
    padding-top: 0;
    border-top: 0;
  }
  li:last-child {
    padding-bottom: 0;
  }
  li p {
    margin: 0;
  }
  li a {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 2.75rem;
    font: var(--font-name);
  }
  img {
    flex: none;
    width: 3.5rem;
    height: 3.5rem;
    object-fit: contain;
  }
  @media (min-width: 62.01rem) {
    .top {
      grid-template-columns: 5fr 7fr;
      align-items: start;
    }
    /* The two columns of the page. The six words fill the wide one. */
    .words {
      grid-template-columns: repeat(12, minmax(0, 1fr));
      align-items: center;
    }
    .words > :global(*) {
      grid-row: 1;
      grid-column: 8 / span 5;
    }
    .words > dl {
      grid-column: 1 / span 7;
    }
    li {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      align-items: center;
    }
  }
</style>
