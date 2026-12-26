<script lang="ts">
  import CreaturePoster from "#lib/components/CreaturePoster.svelte";
  import EndingTiles from "#lib/components/EndingTiles.svelte";
  import HomeParts from "#lib/components/HomeParts.svelte";
  import Head from "#lib/components/Head.svelte";
  import Panorama from "#lib/components/Panorama.svelte";
  import { isDemo } from "#lib/build.ts";
  import { endings } from "#lib/guide/content.ts";
  import { icons } from "#lib/guide/icons.ts";
  import { picture } from "#lib/pictures.ts";
  import {
    demoPath,
    demoUrl,
    discordUrl,
    guidePath,
    origin,
    rulesPath,
    siteName,
  } from "#lib/site.ts";

  const { data } = $props();

  // Without a name of its own, a search engine shows the name of compendiums.org for this subdomain.
  const site = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName,
    url: `${origin}/`,
  };

  const wide = picture("harbor-wide");
  const tall = picture("harbor-tall");
  const party = picture("party-wide");
  const partyTall = picture("party-tall");

  // The game's own subjects, with pictures from the press kit and the Steam page. Nothing here comes
  // from the beta.
  const topics = [
    { picture: "slat-regions", name: "Regions", at: "50% 40%" },
    { picture: "slat-settlements", name: "Settlements", at: "50% 50%" },
    { picture: "slat-characters", name: "Characters", at: "50% 30%" },
    { picture: "slat-spells", name: "Spells", at: "50% 0" },
    { picture: "slat-skills", name: "Skills", at: "50% 20%" },
    { picture: "slat-monsters", name: "Monsters", at: "50% 40%" },
  ].map((topic) => ({ ...topic, ...picture(topic.picture) }));
</script>

<svelte:head>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- fixed text, and a script tag can't hold an expression -->
  {@html `<script type="application/ld+json">${JSON.stringify(site)}</${"script"}>`}
</svelte:head>

<Head
  title="{siteName}: fan-made wiki, guides, and map"
  description="Fan-made Ardenfall wiki with a map{isDemo
    ? ' of the Demo'
    : ''}, its people, creatures and items, and a guide to the quest Between a rock and a hard place."
  path="/"
/>

<section class="hero" aria-label={siteName}>
  <picture>
    <source
      media="(max-width: 34rem)"
      srcset={tall.srcset}
      sizes="100vw"
      width="1920"
      height="2160"
    />
    <img
      src={wide.src}
      srcset={wide.srcset}
      sizes="100vw"
      width="3840"
      height="2160"
      alt="The harbor of Akaga in the evening, with a tall lighthouse, corals and the ribs of a huge creature over the houses"
      fetchpriority="high"
    />
  </picture>
  <div class="lead brushed">
    <div>
      <h1>Ardenfall <span>Compendium</span></h1>
      <p>Fan-made wiki, guides, and map for the open-world RPG by Spellcast Studios</p>
    </div>
    <div class="buttons">
      <a class="button" href={isDemo ? demoPath : "/quests"}>{isDemo ? "Demo guide" : "Quests"}</a>
      <a class="button quiet" href={demoUrl}>Demo on Steam</a>
    </div>
  </div>
</section>

<section class="event brushed" aria-labelledby="quest">
  <div class="stage"><CreaturePoster level="h2" id="quest" /></div>
</section>
<section class="ways" aria-label="The guide">
  <div class="pitch">
    <p>
      A Giant Creature is stuck in the pass between Bisawa and Akaga. The quest has five endings.
    </p>
  </div>
  <div class="tiles"><EndingTiles {endings} {icons} page={guidePath} hrefs={data.endings} /></div>
</section>

<section class="where" aria-labelledby="where">
  <div class="intro">
    <h2 id="where">Quest area</h2>
    <p>
      The quest takes place in Bisawa, a settlement on the Suromi Coast, and in the coral forest
      behind it.
    </p>
    <a class="button quiet" href="/map">World map</a>
  </div>
  <Panorama page={guidePath} hasParts={isDemo} />
</section>

<HomeParts parts={data.parts} />
{#if data.rules}
  <section class="rules" aria-labelledby="rules">
    <img
      src={data.rules.src}
      srcset={data.rules.srcset}
      sizes="(max-width: 62rem) 92vw, 45vw"
      alt=""
      loading="lazy"
      decoding="async"
    />
    <div>
      <h2 id="rules">How the game works</h2>
      <a class="button quiet" href={rulesPath}>All rules</a>
    </div>
  </section>
{/if}

<!-- The full compendium holds what this announces. -->
{#if isDemo}<section class="next brushed-below" aria-labelledby="next">
    <div class="intro">
      <h2 id="next">Early Access</h2>
      <p>
        Early Access is planned for 25 January 2027. Pages about the full game will be added after
        that.
      </p>
    </div>
    <ul class="slats">
      {#each topics as topic (topic.name)}
        <li>
          <img
            src={topic.src}
            srcset={topic.srcset}
            sizes="(max-width: 40rem) 48vw, (max-width: 64rem) 33vw, 20vw"
            width="648"
            height="1080"
            alt=""
            loading="lazy"
            decoding="async"
            style:object-position={topic.at}
          />
          <h3>{topic.name}</h3>
        </li>
      {/each}
    </ul>
  </section>{/if}

<section class="demo" aria-labelledby="demo">
  <picture>
    <source
      media="(max-width: 48rem)"
      srcset={partyTall.srcset}
      sizes="100vw"
      width="1020"
      height="1020"
    />
    <img
      src={party.src}
      srcset={party.srcset}
      sizes="100vw"
      width="1920"
      height="960"
      alt="Ardenfall key art with a dwarf, a mage, a warrior and a masked fighter"
      loading="lazy"
      decoding="async"
    />
  </picture>
  <div class="brushed">
    <h2 id="demo">The Demo</h2>
    <div>
      <p>
        The Demo is free on Steam and takes one and a half to two hours. It has two quests and two
        dungeons.
      </p>
      <div class="buttons">
        <a class="button" href={demoUrl}>Demo on Steam</a>
        <a class="button quiet" href={discordUrl}>Ardenfall Discord</a>
      </div>
    </div>
  </div>
</section>

<style>
  /* The name, the buttons and the start of the quest show below the picture without scrolling. */
  .hero img {
    width: 100%;
    height: clamp(18rem, 100svh - 17.5rem, 56vw);
    object-fit: cover;
    object-position: 50% 34%;
  }
  .lead {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4) var(--space-6);
    padding: var(--space-3) var(--sides) calc(var(--space-3) + var(--brush));
    background: var(--ground);
  }
  .lead h1 {
    font: 700 clamp(3.25rem, 5.2vw, 5.5rem) / 0.95 var(--display);
  }
  .lead span {
    color: #ffc9a0;
  }
  .lead > div:first-child {
    flex: 1 1 28rem;
  }
  .lead p {
    margin-top: 0.5rem;
    text-wrap: balance;
    font-size: var(--text-lead);
    line-height: 1.4;
  }

  .event {
    background: linear-gradient(var(--crimson) 70%, var(--crimson-deep));
  }
  .event::before {
    background: var(--crimson);
  }
  .stage {
    background: inherit;
  }

  .ways,
  .next {
    padding: var(--space-4) var(--sides) var(--space-6);
  }
  .intro {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: var(--space-4) var(--space-6);
  }
  .intro p {
    max-width: 46rem;
    text-wrap: balance;
    font-size: var(--text-lead);
    line-height: 1.4;
  }
  .pitch p {
    max-width: 44rem;
    margin: 0 auto;
    font-size: var(--text-lead);
    line-height: 1.4;
    text-align: center;
    text-wrap: balance;
  }
  .tiles {
    margin-top: var(--space-5);
    container-type: inline-size;
  }

  .next {
    background: var(--ground);
  }
  .where {
    padding-bottom: var(--space-4);
  }
  .where .intro {
    padding: 0 var(--sides) var(--space-3);
  }
  .rules {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(24rem, 100%), 1fr));
    align-items: center;
    gap: var(--space-4) var(--space-5);
    padding: var(--space-4) var(--sides) var(--space-6);
  }
  .rules img {
    width: 100%;
    aspect-ratio: 2;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  .rules .button {
    margin-top: var(--space-4);
  }
  .where .button {
    grid-column: -2;
    justify-self: start;
  }
  .where .intro,
  .next .intro {
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  }
  .slats {
    display: flex;
    gap: 0.375rem;
    height: clamp(18rem, 27vw, 26rem);
    margin: var(--space-4) calc(-1 * var(--space-3)) 0;
  }
  li {
    --slant: 1.75rem;
    position: relative;
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    justify-content: flex-end;
    min-width: 0;
    margin-right: calc(-1 * var(--slant));
    padding: var(--space-3) calc(var(--slant) + 0.25rem) var(--space-3) var(--space-3);
    overflow: clip;
    background: var(--panel);
    clip-path: polygon(
      var(--slant) 0,
      100% 0.25rem,
      calc(100% - var(--slant)) 100%,
      0 calc(100% - 0.25rem)
    );
    text-shadow: 0 1px 6px rgb(24 7 10 / 70%);
  }
  li:last-child {
    margin-right: 0;
  }
  li img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: filter var(--calm);
  }
  li::after {
    content: "";
    position: absolute;
    inset: 55% 0 0;
    background: linear-gradient(to top, rgb(24 7 10 / 88%) 25%, rgb(24 7 10 / 0%));
  }
  h3 {
    position: relative;
    z-index: 1;
    font: 700 clamp(1.5rem, 1rem + 1vw, 2.125rem) / 1.05 var(--display);
  }

  .demo picture img {
    width: 100%;
    height: auto;
    max-height: 46rem;
    object-fit: cover;
    object-position: 50% 20%;
  }
  .demo > .brushed {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
    align-items: center;
    gap: var(--space-3) var(--space-6);
    padding: var(--space-4) var(--sides) calc(var(--space-6) + var(--brush));
    background: var(--crimson);
  }
  .demo h2 {
    font-size: var(--title-1);
  }
  .demo p {
    margin-bottom: var(--space-4);
    font-size: var(--text-lead);
    line-height: 1.4;
  }

  @media (hover: hover) {
    li:hover img {
      filter: brightness(1.18);
    }
  }
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    li img {
      transition:
        filter var(--calm),
        scale var(--slow) var(--ease);
    }
    li:hover img {
      scale: 1.05;
    }
  }

  @media (max-width: 64rem) {
    .slats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      height: auto;
      margin-inline: 0;
    }
    li {
      --slant: 0px;
      margin: 0;
      padding: var(--space-3) var(--space-3) var(--space-3);
      aspect-ratio: 1;
      clip-path: var(--chipped);
    }
  }
  @media (max-width: 34rem) {
    .hero img {
      height: clamp(16rem, 100svh - 27rem, 110vw);
      object-position: 60% 50%;
    }
    .lead h1 {
      font-size: min(15vw, 3.5rem);
    }
    .lead span {
      display: block;
    }
  }
  @media (max-width: 48rem) {
    .intro,
    .where .intro,
    .next .intro,
    .demo > .brushed {
      grid-template-columns: minmax(0, 1fr);
    }
    .intro {
      gap: var(--space-3);
      justify-items: start;
    }
  }
  @media (max-width: 40rem) {
    .slats {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    li {
      aspect-ratio: 5 / 4;
      padding: 0.75rem;
    }
    li h3 {
      font-size: clamp(1.25rem, 6vw, 1.5rem);
    }
  }
</style>
