<script lang="ts">
  import CreaturePoster from "#lib/components/CreaturePoster.svelte";
  import EndingTiles from "#lib/components/EndingTiles.svelte";
  import Head from "#lib/components/Head.svelte";
  import Lockup from "#lib/components/Lockup.svelte";
  import Panorama from "#lib/components/Panorama.svelte";
  import { endings } from "#lib/guide/content.ts";
  import { icons } from "#lib/guide/icons.ts";
  import { picture } from "#lib/pictures.ts";
  import { demoUrl, discordUrl, guidePath, origin, siteName } from "#lib/site.ts";

  // Without a name of its own, a search engine shows the name of compendiums.org for this subdomain.
  const site = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName,
    url: `${origin}/`,
  };

  const wide = picture("light-wide");
  const tall = picture("light-tall");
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
  title="{siteName}: guide to the Ardenfall Demo"
  description="Unofficial guide to Ardenfall. Walkthrough of the Demo quest Between a rock and a hard place, with its five endings and a map."
  path="/"
/>

<section class="hero" aria-label={siteName}>
  <div class="window">
    <div class="scene">
      <picture>
        <source
          media="(max-width: 34rem)"
          srcset={tall.srcset}
          sizes="max(35rem, 108svh - 9.75rem)"
          width="1170"
          height="1080"
        />
        <img
          src={wide.src}
          srcset={wide.srcset}
          sizes="max(130vw, 178svh)"
          width="1920"
          height="1080"
          alt="A lighthouse over a harbor town at sunset, with a green beam to the left"
          fetchpriority="high"
        />
      </picture>
    </div>
  </div>
  <div class="lead">
    <h1><Lockup /></h1>
    <p>Unofficial guides and maps</p>
    <div class="buttons">
      <a class="button" href={guidePath}>Quest guide</a>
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
      A Giant Creature is stuck in the pass between Bisawa and Akaga, and you can deal with it in
      five ways.
    </p>
  </div>
  <div class="tiles"><EndingTiles {endings} {icons} page={guidePath} /></div>
</section>

<section class="where" aria-labelledby="where">
  <div class="intro">
    <h2 id="where">Quest area</h2>
    <p>
      The quest takes place in Bisawa, a village on the Suromi Coast, and in the coral forest behind
      it.
    </p>
  </div>
  <Panorama page={guidePath} />
</section>

<section class="next brushed-below" aria-labelledby="next">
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
</section>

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
  .hero {
    /* The picture lies under the header too. */
    margin-top: calc(-1 * var(--header));
    position: relative;
    display: grid;
    align-items: start;
    --height: clamp(42rem, 100svh, max(62rem, 56vw));
    /* The width of the picture. It has to fill the window and leave the sky over the beam enough room. */
    --scene: max(130vw, var(--height) * 1.7778);
    min-height: var(--height);
    background: #5c2029;
  }
  .window {
    position: absolute;
    inset: 0;
    overflow: hidden;
    container-type: size;
  }
  /* The lamp stands at two thirds of the window, and the beam runs to the left edge under the name. */
  .scene {
    position: absolute;
    left: min(0px, 68cqw - var(--scene) * 0.503);
    width: var(--scene);
    aspect-ratio: 16 / 9;
  }
  .scene img {
    width: 100%;
    height: 100%;
  }
  /* Keeps the text readable. At the top the shade thins out so slowly that it has no edge. */
  .window::after {
    --dusk: linear-gradient(
      rgb(52 12 14 / 58%),
      rgb(52 12 14 / 50%) 2.5rem,
      rgb(52 12 14 / 36%) 4.25rem,
      rgb(52 12 14 / 18%) 6.5rem,
      rgb(52 12 14 / 6%) 9rem,
      rgb(52 12 14 / 0%) 12rem
    );
    content: "";
    position: absolute;
    inset: 0;
    background:
      var(--dusk),
      radial-gradient(
        58vw 62% at calc(var(--sides) + 4vw) 16%,
        rgb(56 10 32 / 80%) 12%,
        rgb(56 10 32 / 52%) 48%,
        rgb(56 10 32 / 0%)
      ),
      linear-gradient(to top, rgb(48 12 20 / 78%), rgb(48 12 20 / 0%) 38%);
  }
  /* It ends where the beam begins, so the name stands in the middle of the sky. */
  .lead {
    position: relative;
    display: grid;
    align-content: center;
    width: 100%;
    min-height: calc(var(--scene) * 0.236);
    padding: var(--header) var(--sides) 0;
  }
  /* The second size is the room that header, line and buttons leave in a low sky. */
  .lead h1 {
    --share: 41vw;
    width: clamp(17rem, min(var(--share), var(--scene) * 0.774 - 40rem), 58rem);
  }
  .lead p {
    margin: 0.8em 0 var(--space-4);
    font-size: clamp(1.25rem, 1.5vw, 1.9rem);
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
  @media (max-width: 64rem) {
    .lead h1 {
      --share: 52vw;
    }
  }
  /* A phone has no room beside the tower, so the name stands under the beam, where the picture ends. */
  @media (max-width: 34rem) {
    .hero {
      --height: clamp(41rem, 100svh, 58rem);
      --scene: (var(--height) - 9rem) * 1.0833;
      align-items: end;
      background: #2a0e14;
    }
    .scene {
      left: calc(72cqw - var(--scene) * 0.718);
      width: calc(var(--scene));
      aspect-ratio: 13 / 12;
    }
    .window::after {
      background:
        var(--dusk),
        linear-gradient(
          to top,
          #2a0e14 9.1rem,
          rgb(42 14 20 / 92%) 15rem,
          rgb(42 14 20 / 60%) 20rem,
          rgb(42 14 20 / 0%) 27rem
        );
    }
    .lead {
      min-height: 0;
      padding: 17rem var(--sides) calc(var(--brush) + var(--space-4));
    }
    .lead h1 {
      width: min(100%, 24rem);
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
