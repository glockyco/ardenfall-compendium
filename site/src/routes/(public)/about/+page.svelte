<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { isDemo, titled } from "#lib/build.ts";
  import ListRow from "#lib/full/ListRow.svelte";
  import Opening from "#lib/full/Opening.svelte";
  import Page from "#lib/full/Page.svelte";
  import Part from "#lib/full/Part.svelte";
  import Rows from "#lib/full/Rows.svelte";
  import Scene from "#lib/full/Scene.svelte";
  import Title from "#lib/full/Title.svelte";
  import { compendiumMark, picture } from "#lib/pictures.ts";
  import {
    aboutPath,
    compendiums,
    demoUrl,
    discordUrl,
    gameUrl,
    reportUrl,
    supportUrl,
  } from "#lib/site.ts";

  const campfire = { ...picture("demo-campfire"), width: 3840, height: 1920 };
</script>

<Head
  title={titled("About")}
  description="WoW_Much makes the Ardenfall Compendium, a fan-made wiki with data from the game's files. It isn't affiliated with Spellcast Studios."
  path={aboutPath}
/>

<Scene
  picture={campfire}
  position="50% 60%"
  alt="Villagers of Bisawa sit around a campfire in the evening"
>
  <Title name="About" />
</Scene>

{#snippet lead()}
  <Opening
    pieces={[
      { text: "A fan-made wiki, map and guide for " },
      { text: "Ardenfall", href: gameUrl },
      { text: ", the open-world RPG by Spellcast Studios." },
    ]}
  />
{/snippet}
{#snippet author()}
  <Part id="author" title="Who makes it">
    <p>
      I'm WoW_Much. You can <a href={supportUrl}>support me on Ko-fi</a>. I also make compendiums
      for other games:
    </p>
    <Rows>
      {#each compendiums as { name, href } (href)}
        <ListRow {name} {href}>
          {#snippet mark()}<img
              src={compendiumMark(href)}
              alt=""
              width="44"
              height="44"
            />{/snippet}
        </ListRow>
      {/each}
    </Rows>
  </Part>
{/snippet}

<Page above={lead} side={author}>
  <Part id="game" title={isDemo ? "Demo and full game" : "The game"}>
    {#if isDemo}
      <p>
        All pages are about the <a href={demoUrl}>Ardenfall Demo</a>, which is free on Steam. Early
        Access is planned for 25 January 2027. Pages about the full game will be added after that.
      </p>
    {:else}<p>All pages are about the full game.</p>{/if}
  </Part>
  <Part id="sources" title="Data and pictures">
    <p>
      Items, prices, chances, people, creatures and places come from the files of the game. The
      guides are written by hand.
    </p>
    <p>
      Most pictures are screenshots and item models from the game. The key art and some pictures on
      the home page are from the studio's press kit, trailer and Steam page.
    </p>
  </Part>
  <Part id="mistakes" title="Mistakes">
    <p>
      If something is wrong or missing, please <a href={reportUrl}>report it on GitHub</a>. Add the
      page and what you saw in the game. You need a GitHub account for that.
    </p>
  </Part>
  <Part id="rights" title="Unofficial fan project">
    <p>
      Ardenfall and its names, artwork and assets belong to Spellcast Studios. This site isn't
      affiliated with the studio. The developers are on the
      <a href={discordUrl}>Ardenfall Discord</a>.
    </p>
  </Part>
</Page>

<style>
  p + p {
    margin-top: var(--space-2);
  }
  img {
    border-radius: 0.375rem;
  }
</style>
