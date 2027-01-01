<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import Cards from "./Cards.svelte";
  import type { Greeting as Line, loreWords } from "./glossary.server.ts";
  import Greeting from "./Greeting.svelte";
  import type { loreOverview } from "./loreoverview.server.ts";
  import LoreHistory from "./LoreHistory.svelte";
  import LorePost from "./LorePost.svelte";
  import LorePowers from "./LorePowers.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";

  /** What kind of world this is, what happened in it, what people disagree about and where to read on. */
  const {
    data,
  }: {
    data: ReturnType<typeof loreOverview> & {
      greeting: Line | undefined;
      words: ReturnType<typeof loreWords>;
    };
  } = $props();
  const { powers, history, subjects, ...about } = $derived(data.overview);
</script>

<Head title="Lore" description={data.description} path="/lore" />

<Scene picture={about.picture} isLow position="50% 40%" alt=""><Title name="Lore" /></Scene>

{#snippet above()}
  <div class="top">
    <div class="lead">
      {#each about.intro as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
    </div>
    {#if about.post}<div><LorePost {...about.post} /></div>{/if}
  </div>
{/snippet}
<Page {above}>
  <Part id="powers" title={powers.title}><LorePowers {...powers} world={about.world} /></Part>
  <Part id="history" title={history.title}><LoreHistory {...history} /></Part>
  {#if subjects.cards.length > 0}
    <Part id="subjects" title={subjects.title}><Cards items={subjects.cards} /></Part>
  {/if}
  <Part id="questions" title="What people disagree about">
    {#each data.groups as { id, title, cards } (id)}
      <section {id}>
        <h3>{title}</h3>
        <Cards items={cards} heading="h4" />
      </section>
    {/each}
  </Part>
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
  <Part id="words" title="Language" href="/words">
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
  .lead {
    display: grid;
    gap: var(--space-2);
  }
  .lead p {
    --reading: var(--reading-lead);
    margin: 0;
    font: var(--font-lead);
  }
  section {
    margin-top: var(--space-4);
  }
  h3 {
    margin-bottom: var(--space-2);
    font: var(--font-group);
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
    /* The two columns of the page. */
    .top {
      grid-template-columns: repeat(12, minmax(0, 1fr));
      align-items: start;
    }
    .top > * {
      grid-column: span 5;
    }
    .top > .lead {
      grid-column: span 7;
    }
    /* The same. The six words fill the wide one. */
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
