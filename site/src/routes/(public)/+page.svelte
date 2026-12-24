<script lang="ts">
  import Beam from "#lib/components/Beam.svelte";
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
      covers: "Plains, wetlands, ruins and caves, with what grows and lives in each.",
      at: "50% 40%",
    },
    {
      picture: "slat-settlements",
      name: "3 settlements",
      covers: "Shops, homes and the people who live there.",
      at: "50% 50%",
    },
    {
      picture: "slat-characters",
      name: "100+ characters",
      covers: "Where they spend the day, what they sell and which quests they give.",
      at: "50% 30%",
    },
    {
      picture: "slat-spells",
      name: "30+ spells",
      covers: "Fire, frost, flight and summoning, with their costs and effects.",
      at: "50% 0",
    },
    {
      picture: "slat-skills",
      name: "16 skills",
      covers: "What each skill does for your character.",
      at: "50% 20%",
    },
    {
      picture: "slat-monsters",
      name: "20+ monsters",
      covers: "Health, attacks and drops.",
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
  description="Unofficial Ardenfall guide and map. All five endings of the Demo quest Between a rock and a hard place, the locations of the three plants and what to do if Hermit Yogek is dead."
  path="/"
/>

<section class="hero" aria-label={siteName}>
  <div class="window">
    <div class="scene">
      <picture>
        <source
          media="(max-width: 48rem)"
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
          alt="A lighthouse over a harbour town at sunset"
          fetchpriority="high"
        />
      </picture>
      <span class="wide"><Beam x={64.4} y={30.9} from={8} to={44} /></span>
      <span class="tall"><Beam x={57} y={25.6} from={4} to={20} /></span>
    </div>
  </div>
  <div class="lead">
    <h1><Lockup /></h1>
    <p>
      An unofficial guide and interactive map for Ardenfall, the open-world RPG by Spellcast
      Studios. Start with all five endings of the Demo quest "Between a rock and a hard place".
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
      A Giant Creature is stuck in the pass between Bisawa and Akaga. Complete Hermit Yogek's
      mixture with one of three plants, break the beam in the food store under it, or attack it.
      Each way leads to its own ending and Steam achievement.
    </p>
  </div>
  <div class="tiles"><EndingTiles {endings} {icons} page={guidePath} /></div>
  <p class="go"><a class="button" href={guidePath}>Read the quest guide</a></p>
</section>

<section class="where" aria-labelledby="where">
  <div class="intro">
    <h2 id="where">Where the quest takes place</h2>
    <p>
      Bisawa is a village on the Suromi Coast. Hermit Yogek and two of the plants are in the coral
      forest behind it, the third plant is on a floating island, and the pass to Akaga is in the
      east.
    </p>
  </div>
  <Panorama page={guidePath} />
</section>

<section class="next brushed-below" aria-labelledby="next">
  <div class="intro">
    <h2 id="next">Coming with the full game</h2>
    <p>
      After the release, planned for 25 January 2027, this site grows into a full compendium of the
      Early Access version, with pages for its regions, people, spells and monsters.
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
          style:object-position={topic.at}
        />
        <h3>{topic.name}</h3>
        <p>{topic.covers}</p>
      </li>
    {/each}
  </ul>
  <p class="source">
    Numbers from the <a href={pressKitUrl}>Ardenfall press kit</a>.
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
      alt="Four travellers of Ardenfall: a dwarf with an axe, a horned mage with fire in her hand, a warrior in red armour and a masked fighter with blue feathers"
      loading="lazy"
    />
  </picture>
  <div class="brushed">
    <h2 id="demo">Play the free Demo</h2>
    <div>
      <p>
        The Demo on Steam takes you to the Suromi Coast for one and a half to two hours. It has two
        quests, two dungeons and ten achievements.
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
  .scene > span {
    display: contents;
  }
  .scene > .tall {
    display: none;
  }
  /* Keeps the text readable and hands the picture over to the ground. */
  .window::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      linear-gradient(to top, rgb(34 12 16 / 72%), rgb(34 12 16 / 0%) 34%),
      radial-gradient(75% 95% at 0 100%, rgb(52 12 14 / 88%) 18%, rgb(52 12 14 / 0%));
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
    height: clamp(26rem, 40vw, 38rem);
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
    transition: scale 0.6s cubic-bezier(0.3, 0.7, 0.3, 1);
  }
  li::after {
    content: "";
    position: absolute;
    inset: 35% 0 0;
    background: linear-gradient(to top, rgb(24 7 10 / 92%) 40%, rgb(24 7 10 / 0%));
  }
  li p {
    position: relative;
    z-index: 1;
  }
  h3 {
    position: relative;
    z-index: 1;
    font: 700 clamp(1.4375rem, 1.1rem + 0.8vw, 1.875rem) / 1.05 var(--display);
  }
  /* Room for four lines, so that the names stand in one row. */
  li p {
    min-height: 5.2em;
    margin-top: 0.375rem;
    line-height: 1.3;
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
    li {
      transition: flex-grow 0.45s cubic-bezier(0.3, 0.7, 0.3, 1);
    }
    li:hover {
      flex-grow: 1.35;
    }
    li:hover img {
      scale: 1.04;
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
      aspect-ratio: 4 / 5;
      clip-path: var(--chipped);
    }
  }
  @media (max-width: 48rem) {
    .scene {
      --ratio: 0.5612;
      --lamp: 0.57;
    }
    .scene > .wide {
      display: none;
    }
    .scene > .tall {
      display: contents;
    }
    .window::after {
      background: linear-gradient(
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
      aspect-ratio: 3 / 4;
      padding: 0.75rem;
    }
    li::after {
      inset-block-start: 0;
      background: linear-gradient(to top, rgb(24 7 10 / 90%) 50%, rgb(24 7 10 / 15%));
    }
    li h3 {
      font-size: clamp(1.1875rem, 5.6vw, 1.4375rem);
    }
    li p {
      min-height: 0;
    }
  }
</style>
