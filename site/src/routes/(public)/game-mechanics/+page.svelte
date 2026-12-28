<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import Cards from "#lib/full/Cards.svelte";
  import { holdHeadings } from "#lib/full/held.svelte.ts";
  import Overview from "#lib/full/Overview.svelte";
  import Topic from "#lib/full/mechanics/Topic.svelte";
  import Page from "#lib/full/Page.svelte";
  import Scene from "#lib/full/Scene.svelte";
  import Title from "#lib/full/Title.svelte";
  import { title } from "#lib/guide/mechanics.ts";
  import { rulesRoute } from "#lib/site.ts";

  const { data } = $props();
  holdHeadings(
    () => data.topics.map(({ id, title: name, art }) => ({ id, name, art })),
    "All of Game Mechanics",
  );
</script>

<Head
  title={titled(title)}
  description="How to heal, block, pick locks, cast spells, get rid of a bounty and trade in the Ardenfall Demo, with all controls."
  path={rulesRoute}
/>

{#snippet below()}
  <div class="topics">
    <Cards
      items={data.topics.map(({ id, title: name, emblem }) => ({
        ...emblem,
        name,
        href: `#${id}`,
      }))}
      heading="p"
    />
  </div>
  {#each data.topics as topic (topic.id)}<Topic {topic} drawings={data.drawings} />{/each}
{/snippet}

<Scene
  picture={data.scene}
  position="50% 68%"
  alt="Someone blocks the hit of a feathered creature with a glowing sword"
  isLow
>
  <Title name={title} />
</Scene>
<Page {below} />
<Overview />

<style>
  /* On a phone they are a short way to a rule and not the page itself. */
  @media (max-width: 40rem) {
    .topics {
      --least: 6.25rem;
      --between: var(--space-2);
    }
  }
  /* Thirteen of them stand in two lines. */
  @media (min-width: 62.01rem) {
    .topics {
      --cards: 7;
      --most: 7;
      --least: 6.25rem;
      --between: 1.25rem;
    }
  }
</style>
