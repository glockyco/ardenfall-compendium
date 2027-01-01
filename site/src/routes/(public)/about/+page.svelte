<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { dataDay, gameVersion, isIndexed } from "#lib/build.ts";
  import MenuArt from "#lib/components/MenuArt.svelte";
  import Page from "#lib/full/Page.svelte";
  import Part from "#lib/full/Part.svelte";
  import Scene from "#lib/full/Scene.svelte";
  import Title from "#lib/full/Title.svelte";
  import { authorPicture, picture } from "#lib/pictures.ts";
  import {
    aboutPath,
    bugsPath,
    compendiumsUrl,
    contactUrl,
    discordUrl,
    gameUrl,
    guideUrl,
    reportUrl,
    supportUrl,
  } from "#lib/site.ts";

  const { data } = $props();
  const campfire = { ...picture("campfire"), width: 3840, height: 1920 };
  const map = picture("map");
</script>

<Head
  title="About"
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
        I also make <a href={compendiumsUrl}>compendiums for other games</a>. If you like them, you
        can support me <a href={supportUrl}>on&nbsp;Ko-fi</a>.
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
        <p>All items, creatures, prices, drop chances and maps come from the game's&nbsp;files.</p>
      </li>
      <li>
        {@render shot(data.played.src, data.played.srcset)}
        <h3>Tests</h3>
        <p>Some things aren't in the files. I test those in the&nbsp;game.</p>
      </li>
      <li>
        {#if data.written}{@render shot(data.written.src, data.written.srcset)}{/if}
        <h3>Guides</h3>
        <p>After an update of the game, I check the guides against the new&nbsp;data.</p>
      </li>
    </ul>
    <p class="credit">
      Most pictures are screenshots and item models from the game. A few are from Spellcast Studios'
      press kit and trailer.
    </p>
  </Part>
  <Part id="ardenfall" title="About the game">
    <ul class="three">
      <li id="game">
        <h3>Version</h3>
        <p>
          This compendium is for version {gameVersion} of the <a href={gameUrl}>full game</a>. I
          last updated the data on {dataDay}. I also keep a list of
          <a href={bugsPath}>known bugs</a>.
        </p>
      </li>
      <li id="buy">
        <h3>Where to buy it</h3>
        <p>
          Ardenfall is available on Steam and GOG. It has been in Early Access since 25&nbsp;January
          2027.
        </p>
      </li>
      <li id="languages">
        <h3>Languages</h3>
        <p>
          Ardenfall is only available in English for now. Spellcast Studios plans to add other
          languages during Early&nbsp;Access.
        </p>
      </li>
    </ul>
  </Part>
  <Part id="project" title="About the site">
    <ul class="three">
      <li id="mistakes">
        <h3>Questions and mistakes</h3>
        {#if isIndexed}
          <!-- prettier-ignore -->
          <p>
          If you find a mistake or have a question, please let me know. You can message me on <a href={contactUrl}>Discord</a> (wow_much), comment on my <a href={guideUrl}>Steam guide</a> or open an issue on <a href={reportUrl}>GitHub</a>.
        </p>
        {:else}
          <!-- The Steam guide and the list on GitHub are public. -->
          <p>
            If you find a mistake or have a question, please message me on <a href={contactUrl}>
              Discord
            </a> (wow_much).
          </p>
        {/if}
      </li>
      <li id="rights">
        <h3>Fan-made project</h3>
        <p>
          I'm just a fan and don't work for Spellcast Studios. Ardenfall and its artwork belong to
          them. If you want to talk to the developers, join the <a href={discordUrl}>
            Ardenfall Discord
          </a>.
        </p>
      </li>
    </ul>
  </Part>
</Page>

<style>
  p + p {
    margin-top: var(--space-2);
  }
  .hello {
    display: grid;
    justify-items: start;
    gap: var(--space-4) var(--space-5);
    font: var(--font-lead);
  }
  .hello img {
    width: 12rem;
    height: 12rem;
  }
  .greeting {
    font: var(--font-part);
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
    font: var(--font-tile);
  }
  @media (min-width: 70rem) {
    .holds b {
      font: var(--font-group);
    }
  }
  .tile {
    position: relative;
    aspect-ratio: 4 / 3;
    clip-path: var(--chipped);
  }
  .three {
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
    font: var(--font-small);
  }
  h3 {
    margin-bottom: var(--space-1);
  }
  @media (min-width: 40.01rem) {
    .holds {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .hello {
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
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
