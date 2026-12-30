<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import type { Greeting as Line } from "./glossary.server.ts";
  import Greeting from "./Greeting.svelte";
  import type { loreList } from "./lore.server.ts";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Title from "./Title.svelte";

  /** The questions about the world, and the books that belong together. */
  const { data }: { data: ReturnType<typeof loreList> & { greeting: Line | undefined } } = $props();
  const { post } = $derived(data);
</script>

<Head title={titled("Lore")} description={data.description} path="/lore" />

{#snippet above()}
  <div class="top">
    <div>
      <Title name="Lore" />
    </div>
    <div class="quote">
      <p>"{post.quote}"</p>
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
  {#if data.greeting}
    <Part id="words" title="Words and languages" href="/words">
      <Greeting greeting={data.greeting} />
      <p class="all"><a href="/words">All words and what they mean</a></p>
    </Part>
  {/if}
</Page>

<style>
  .all {
    margin-top: var(--space-4);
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
    .top {
      grid-template-columns: 5fr 7fr;
      align-items: start;
    }
    li {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      align-items: center;
    }
  }
</style>
