<script lang="ts">
  import CreaturePoster from "#lib/components/CreaturePoster.svelte";
  import EndingTiles from "#lib/components/EndingTiles.svelte";
  import Head from "#lib/components/Head.svelte";
  import Lockup from "#lib/components/Lockup.svelte";
  import Panorama from "#lib/components/Panorama.svelte";
  import { endings } from "#lib/guide/content.ts";
  import { icons } from "#lib/guide/icons.ts";
  import { picture } from "#lib/pictures.ts";
  import { demoUrl, discordUrl, guidePath, origin, pressKitUrl, siteName } from "#lib/site.ts";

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

  // Numbers and subjects are the studio's own, from the press kit and the Steam page. Nothing here
  // comes from the beta.
  const topics = [
    {
      picture: "slat-regions",
      name: "3 regions",
      at: "50% 40%",
    },
    {
      picture: "slat-settlements",
      name: "3 settlements",
      at: "50% 50%",
    },
    {
      picture: "slat-characters",
      name: "100+ characters",
      at: "50% 30%",
    },
    {
      picture: "slat-spells",
      name: "30+ spells",
      at: "50% 0",
    },
    {
      picture: "slat-skills",
      name: "16 skills",
      at: "50% 20%",
    },
    {
      picture: "slat-monsters",
      name: "20+ monsters",
      at: "50% 40%",
    },
  ].map((topic) => ({ ...topic, ...picture(topic.picture) }));
</script>

<svelte:head>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- fixed text, and a script tag can't hold an expression -->
  {@html `<script type="application/ld+json">${JSON.stringify(site)}</${"script"}>`}
</svelte:head>

<Head
  title="{siteName}: guide to the Ardenfall Demo"
  description="Unofficial Ardenfall guide with a map: all five endings of the Demo quest Between a rock and a hard place, where to find the three plants and what to do if Hermit Yogek is dead."
  path="/"
/>

<section class="hero" aria-label={siteName}>
  <div class="window">
    <div class="scene">
      <picture>
        <source
          media="(max-width: 34rem)"
          srcset={tall.srcset}
          sizes="max(100vw, 57svh)"
          width="1100"
          height="1960"
        />
        <img
          src={wide.src}
          srcset={wide.srcset}
          sizes="max(100vw, 159svh)"
          width="3300"
          height="2080"
          alt="A lighthouse over a harbor town at sunset"
          fetchpriority="high"
        />
      </picture>
    </div>
  </div>
  <div class="lead">
    <h1><Lockup /></h1>
    <p>
      A fan-made guide to Ardenfall, the open-world RPG by Spellcast Studios. So far it covers the
      Demo quest "Between a rock and a hard place", with a map and all five endings.
    </p>
    <div class="buttons">
      <a class="button" href={guidePath}>Read the quest guide</a>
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
      Hermit Yogek has a mixture that needs one of three plants. You can also break the beam in the
      food store below the creature, or just attack it.
    </p>
  </div>
  <div class="tiles"><EndingTiles {endings} {icons} page={guidePath} /></div>
  <p class="go"><a class="button" href={guidePath}>Read the quest guide</a></p>
</section>

<section class="where" aria-labelledby="where">
  <div class="intro">
    <h2 id="where">Where the quest takes place</h2>
    <p>
      The quest plays out around Bisawa, a village on the Suromi Coast. Yogek and two of the plants
      are in the coral forest behind it. The third plant is on a floating island, and the creature
      is in the pass to the east.
    </p>
  </div>
  <Panorama page={guidePath} />
</section>

<section class="next brushed-below" aria-labelledby="next">
  <div class="intro">
    <h2 id="next">Coming with Early Access</h2>
    <p>
      Ardenfall's Early Access is planned to start on 25 January 2027. After that, this site will
      grow to cover the whole game.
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
        <h3><b>{topic.name.split(" ")[0]}</b> {topic.name.split(" ").slice(1).join(" ")}</h3>
      </li>
    {/each}
  </ul>
  <p class="source">
    The numbers are from the <a href={pressKitUrl}>Ardenfall press kit</a>.
  </p>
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
      alt="Four travelers of Ardenfall: a dwarf with an axe, a horned mage with fire in her hand, a warrior in red armor and a masked fighter with blue feathers"
      loading="lazy"
      decoding="async"
    />
  </picture>
  <div class="brushed">
    <h2 id="demo">Play the free Demo</h2>
    <div>
      <p>
        The Demo is free on Steam and takes one and a half to two hours. It's set on the Suromi
        Coast and has two quests, two dungeons and ten achievements.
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
    align-items: end;
    min-height: clamp(42rem, 100svh, 62rem);
    background: #97392a;
  }
  .window {
    position: absolute;
    inset: 0;
    overflow: hidden;
    container-type: size;
  }
  /* As large as it has to be to fill the window, with the lighthouse at the same share of its width. */
  .scene {
    --ratio: 1.5865;
    --lamp: 0.644;
    --wide: max(100cqw, 100cqh * var(--ratio));
    position: absolute;
    left: calc((100cqw - var(--wide)) * var(--lamp));
    width: var(--wide);
    aspect-ratio: var(--ratio);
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
      var(--dusk), radial-gradient(75% 95% at 0 100%, rgb(52 12 14 / 88%) 18%, rgb(52 12 14 / 0%));
  }
  .lead {
    position: relative;
    width: 100%;
    padding: 6rem var(--sides) calc(var(--brush) + var(--space-5));
  }
  .lead > * {
    max-width: clamp(20rem, 41vw, 38rem);
  }
  .lead p {
    margin: var(--space-3) 0 var(--space-4);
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
  .go {
    margin-top: var(--space-5);
    text-align: center;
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
    height: clamp(22rem, 34vw, 32rem);
    margin: var(--space-5) calc(-1 * var(--space-3)) 0;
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
    padding: var(--space-3) calc(var(--slant) + 0.5rem) var(--space-4) var(--space-3);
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
    inset: 45% 0 0;
    background: linear-gradient(to top, rgb(24 7 10 / 90%) 30%, rgb(24 7 10 / 0%));
  }
  h3 {
    position: relative;
    z-index: 1;
    font: 700 clamp(1.4375rem, 1.1rem + 0.8vw, 1.875rem) / 1.05 var(--display);
  }
  b {
    display: block;
    margin-bottom: 0.1em;
    font-size: 2.1em;
    line-height: 0.9;
  }
  .source {
    margin-top: var(--space-3);
    color: var(--ink-soft);
    font-size: var(--text-small);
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
  /* The name stands before the tower here. */
  @media (min-width: 34.01rem) and (max-width: 48rem) {
    .window::after {
      background:
        var(--dusk), linear-gradient(to top, rgb(38 12 15 / 90%) 25%, rgb(52 12 14 / 0%) 78%);
    }
  }
  /* The crop for phones. On a wider window its beam would run behind the name. */
  @media (max-width: 34rem) {
    .scene {
      --ratio: 0.5612;
      --lamp: 0.57;
    }
    .window::after {
      background:
        var(--dusk),
        linear-gradient(
          to top,
          rgb(34 12 16 / 94%) 12%,
          rgb(44 12 14 / 78%) 38%,
          rgb(52 12 14 / 0%) 66%
        );
    }
    .hero {
      min-height: clamp(41rem, 100svh, 58rem);
    }
    .lead {
      padding-top: 17rem;
      padding-bottom: calc(var(--brush) + var(--space-4));
    }
    .lead > * {
      max-width: 34rem;
    }
    .lead p {
      margin-bottom: var(--space-3);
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
      aspect-ratio: 5 / 6;
      padding: 0.75rem;
    }
    li h3 {
      font-size: clamp(1.1875rem, 5.6vw, 1.4375rem);
    }
  }
</style>
