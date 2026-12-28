<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import MenuSuns from "#lib/components/MenuSuns.svelte";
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
  title={titled(`${title} and controls`)}
  description="How to heal, block, pick locks, cast spells, get rid of a bounty and trade in the Ardenfall Demo, with all controls."
  path={rulesRoute}
/>

{#snippet below()}
  <div class="topics">
    <MenuSuns
      entries={data.topics.map(({ id, title: name, art }) => ({ name, href: `#${id}`, art }))}
      most={[3, 3, 5, 7]}
      sizes="9rem"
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
  .topics {
    --sun-size: clamp(5.5rem, 27vw, 6.5rem);
    --sun-name: 700 var(--title-4) / 1.1 var(--display);
  }
  @media (max-width: 22.5rem) {
    .topics {
      --sun-name: 700 1.0625rem / 1.1 var(--display);
    }
  }
  @media (min-width: 40.01rem) {
    .topics {
      --sun-size: 8rem;
    }
  }
</style>
