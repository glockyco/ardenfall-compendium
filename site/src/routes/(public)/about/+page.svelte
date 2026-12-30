<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { dataDay, gameVersion, isDemo, isIndexed, titled } from "#lib/build.ts";
  import MenuArt from "#lib/components/MenuArt.svelte";
  import { cavernPath } from "#lib/guide/islands.ts";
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
    guideUrl,
    reportUrl,
    supportUrl,
  } from "#lib/site.ts";

  const { data } = $props();
  const campfire = { ...picture("demo-campfire"), width: 3840, height: 1920 };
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
        Studios. I hope you enjoy using it as much as I enjoyed making&nbsp;it!
      </p>
      <p>
        I also make compendiums for other games, which are at the bottom of every page. If you like
        them, you can support me <a href={supportUrl}>on&nbsp;Ko-fi</a>.
      </p>
    </div>
  </div>
{/snippet}
{#snippet shot(src: string, srcset: string, isMap = false)}
  <span class="shot" class:map={isMap}>
    <img {src} {srcset} sizes="(max-width: 40rem) 92vw, 24rem" alt="" loading="lazy" />
  </span>
{/snippet}

<Page above={hello}>
  <Part id="holds" title="In the compendium">
    <ul class="holds">
      {#each data.holds as { name, href, art } (href)}
        <li>
          <a {href}>
            <span class="tile"><MenuArt {art} sizes="(max-width: 40rem) 45vw, 14rem" /></span>
            <b>{name}</b>
          </a>
        </li>
      {/each}
    </ul>
  </Part>
  <Part id="sources" title="Data and pictures">
    <ul class="three">
      <li>
        {@render shot(map.src, map.srcset, true)}
        <h3>Game data</h3>
        <p>
          My tools extract the items, creatures, prices, drop chances and maps from the
          game's&nbsp;files.
        </p>
      </li>
      <li>
        {#if data.played}{@render shot(data.played.src, data.played.srcset)}{/if}
        <h3>Tests</h3>
        <p>
          {#if isDemo}
            If the files don't answer something, a script tests it in the Demo, such as the way into <a
              href={cavernPath}
            >
              a hidden cave
            </a>.
          {:else}If the files don't answer something, a script tests it in the game.{/if}
        </p>
      </li>
      <li>
        {#if data.written}{@render shot(data.written.src, data.written.srcset)}{/if}
        <h3>Guides</h3>
        <p>
          The guides use this data too. After an update, my tools show me which steps&nbsp;changed.
        </p>
      </li>
    </ul>
    <p class="credit">
      Most pictures are screenshots and item models from the game. A few are from the studio's press
      kit and trailer.
    </p>
  </Part>
  <Part id="project" title="About the site">
    <ul class="two">
      <li id="game">
        <h3>{isDemo ? "Demo and full game" : "The game"}</h3>
        <p>
          {#if isDemo}
            All pages are about the <a href={demoUrl}>Ardenfall Demo</a>, which is free on Steam.
            The full game follows once Early Access starts, planned for 25&nbsp;January 2027.
          {:else}All pages are about <a href={gameUrl}>the full game</a>.{/if}
          The data is from version {gameVersion}, as it was on {dataDay}.
        </p>
      </li>
      <li id="unconfirmed">
        <h3>Unconfirmed</h3>
        <p>
          Some things are in the game's files, but nobody knows how to get them. A few others may be
          stuck under the ground or never appear. The site calls them unconfirmed. If you find one
          in the game, please
          <a href={contactUrl}>tell me</a>.
        </p>
      </li>
      <li id="mistakes">
        <h3>Questions and mistakes</h3>
        {#if isIndexed}
          <!-- prettier-ignore -->
          <p>
          Message <a href={contactUrl}>wow_much on Discord</a>, comment on the
          <a href={guideUrl}>Steam guide</a> or <a href={reportUrl}>report a mistake on GitHub</a>.
          Please tell me the page and what you&nbsp;saw.
        </p>
        {:else}
          <!-- The Steam guide and the list on GitHub are public. -->
          <p>
            Message me on <a href={contactUrl}>Discord</a>, where I'm wow_much. Please tell me the
            page and what you&nbsp;saw.
          </p>
        {/if}
      </li>
      <li id="rights">
        <h3>Fan-made project</h3>
        <p>
          Ardenfall and its artwork belong to Spellcast Studios. This site isn't affiliated with
          them. You can find the developers on the <a href={discordUrl}>Ardenfall Discord</a>.
        </p>
      </li>
    </ul>
  </Part>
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
    gap: var(--space-4) var(--space-5);
    font-size: var(--text-lead);
    line-height: 1.45;
  }
  .hello img {
    width: 12rem;
    height: 12rem;
  }
  .greeting {
    font: 700 var(--title-part) / 1.1 var(--display);
  }
  .greeting + p {
    margin-top: var(--space-3);
  }
  .holds {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3) var(--space-2);
  }
  .holds a {
    display: grid;
    gap: var(--space-2);
    color: var(--ink);
    text-align: center;
    text-decoration: none;
  }
  .holds a:hover b {
    color: var(--beam);
  }
  .holds b {
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  .tile {
    position: relative;
    aspect-ratio: 4 / 3;
    clip-path: var(--chipped);
  }
  .three,
  .two {
    display: grid;
    gap: var(--space-5);
  }
  .shot {
    display: block;
    overflow: clip;
    aspect-ratio: 16 / 9;
    margin-bottom: var(--space-3);
    clip-path: var(--chipped);
  }
  .shot img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  /* Close to the village, because around it the map is empty. */
  .map img {
    scale: 2;
    transform-origin: 48% 62%;
  }
  .credit {
    max-width: none;
    margin-top: var(--space-4);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  h3 {
    margin-bottom: var(--space-1);
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  @media (min-width: 40.01rem) {
    .holds {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .hello {
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
    }
    .two {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  /* A tablet has no room for three columns of text, so a picture stands beside its text. */
  @media (min-width: 40.01rem) and (max-width: 62rem) {
    .three > li:has(.shot) {
      display: grid;
      grid-template: "shot name" auto "shot text" 1fr / 15rem minmax(0, 1fr);
      column-gap: var(--space-4);
    }
    .three .shot {
      grid-area: shot;
      margin: 0;
    }
  }
  @media (min-width: 62.01rem) {
    .holds {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
    .three {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
