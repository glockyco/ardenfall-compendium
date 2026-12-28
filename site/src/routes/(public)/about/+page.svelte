<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { isDemo, rulesPath, titled } from "#lib/build.ts";
  import Page from "#lib/full/Page.svelte";
  import Part from "#lib/full/Part.svelte";
  import Scene from "#lib/full/Scene.svelte";
  import Title from "#lib/full/Title.svelte";
  import { authorPicture, picture } from "#lib/pictures.ts";
  import {
    aboutPath,
    contactUrl,
    demoUrl,
    discordUrl,
    gameUrl,
    reportUrl,
    supportUrl,
  } from "#lib/site.ts";

  const campfire = { ...picture("demo-campfire"), width: 3840, height: 1920 };
  const game = picture(isDemo ? "demo-beach" : "harbor-wide");
  const map = picture("map");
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

{#snippet hello()}
  <div class="hello">
    <img src={authorPicture} alt="" width="288" height="288" />
    <div>
      <p class="greeting">Hi, I'm WoW_Much!</p>
      <p>
        I made this compendium for <a href={gameUrl}>Ardenfall</a>, the open-world RPG by Spellcast
        Studios. I hope you enjoy using it as much as I enjoyed making it!
      </p>
      <p>
        I also make compendiums for other games, which you can find at the bottom of every page. If
        you want to support my work, you can do so <a href={supportUrl}>on Ko-fi</a>.
      </p>
    </div>
  </div>
{/snippet}

<Page above={hello}>
  <div class="row">
    <img
      src={game.src}
      srcset={game.srcset}
      sizes="(min-width: 62rem) 36rem, 100vw"
      alt=""
      loading="lazy"
    />
    <Part id="game" title={isDemo ? "Demo and full game" : "The game"}>
      {#if isDemo}
        <p>
          All pages are about the <a href={demoUrl}>Ardenfall Demo</a>, which is free on Steam.
          Early Access is planned for 25 January 2027. Pages about the full game will be added after
          that. <a href="{rulesPath}#saves">Saves from the Demo</a> don't load in Early Access.
        </p>
      {:else}<p>All pages are about the full game.</p>{/if}
    </Part>
  </div>
  <div class="row">
    <div class="map">
      <img
        src={map.src}
        srcset={map.srcset}
        sizes="(min-width: 62rem) 36rem, 100vw"
        alt=""
        loading="lazy"
      />
    </div>
    <Part id="sources" title="Data and pictures">
      <p>
        The data about items, prices, chances, people, creatures and places comes from the game's
        files. The guides are written by hand.
      </p>
      <p>
        Most pictures are screenshots and item models from the game. A few are from the studio's
        press kit and trailer.
      </p>
    </Part>
  </div>
  <div class="row top">
    <Part id="mistakes" title="Questions and mistakes">
      <p>
        If you couldn't find something or spotted a mistake, message
        <a href={contactUrl}>wow_much on Discord</a> or
        <a href={reportUrl}>report it on GitHub</a>. For a mistake, please include the page and what
        you saw in the game.
      </p>
    </Part>
    <Part id="rights" title="Fan-made project">
      <p>
        Ardenfall and its names, artwork and assets belong to Spellcast Studios. This site isn't
        affiliated with the studio. The developers are on the
        <a href={discordUrl}>Ardenfall Discord</a>.
      </p>
    </Part>
  </div>
</Page>

<style>
  p {
    max-width: var(--reading);
  }
  p + p {
    margin-top: var(--space-2);
  }
  .hello {
    display: grid;
    justify-items: start;
    gap: var(--space-4);
  }
  .hello img {
    width: 9rem;
    height: 9rem;
  }
  .greeting {
    font: 700 var(--title-part) / 1.1 var(--display);
  }
  .greeting + p {
    margin-top: var(--space-3);
  }
  .row {
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  .row + .row {
    margin-top: var(--space-part);
  }
  .row img {
    width: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
  }
  .row > img,
  .map {
    clip-path: var(--chipped);
  }
  .map {
    overflow: clip;
  }
  /* Close to the village, because around it the map is empty. */
  .map img {
    scale: 2;
    transform-origin: 48% 62%;
  }
  .top {
    gap: var(--space-part) var(--space-5);
  }
  .row > :global(section:not(:first-child)) {
    margin-top: 0;
  }
  @media (min-width: 40.01rem) {
    .hello {
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
    }
  }
  @media (min-width: 62.01rem) {
    .row {
      /* The columns of `Page`. */
      grid-template-columns: repeat(12, minmax(0, 1fr));
      align-items: center;
    }
    .row > :global(:first-child) {
      grid-column: span 7;
    }
    .row > :global(:last-child) {
      grid-column: span 5;
    }
    .top {
      align-items: start;
    }
    .row > .map {
      order: 1;
      grid-column: span 5;
    }
    .row > .map + :global(section) {
      grid-column: span 7;
    }
  }
</style>
