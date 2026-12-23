<script lang="ts">
  import wide from "#lib/assets/creature-1920.webp";
  import phone from "#lib/assets/creature-phone.webp";
  import EndingTiles from "#lib/components/EndingTiles.svelte";
  import Head from "#lib/components/Head.svelte";
  import { endings } from "#lib/guide/content.ts";
  import { icons } from "#lib/guide/icons.ts";
  import { guidePath, origin, siteName } from "#lib/site.ts";

  // Without a name of its own, a search engine shows the name of compendiums.org for this subdomain.
  const site = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName,
    url: `${origin}/`,
  };
</script>

<svelte:head>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- fixed text, and a script tag can't hold an expression -->
  {@html `<script type="application/ld+json">${JSON.stringify(site)}</${"script"}>`}
</svelte:head>

<Head
  title="{siteName}: guide to the Ardenfall Demo"
  description="Stuck in Bisawa in the Ardenfall Demo? All five endings of Between a rock and a hard place, where the three plants grow and what to do when the hermit is dead."
  path="/"
/>

<div class="hero">
  <picture>
    <source media="(max-width: 48rem)" srcset={phone} width="860" height="715" />
    <img
      src={wide}
      width="1920"
      height="1080"
      alt="The Giant Creature, a huge horned fish with whiskers, stuck in the mouth of a cave"
      fetchpriority="high"
    />
  </picture>
  <div class="lead">
    <h1>Is this in your way?</h1>
    <p>
      There are five ways to move the Giant Creature out of the pass at Bisawa. The guide shows
      where the three plants grow, how to reach the beam and what to do when the hermit is dead.
    </p>
    <a class="button" href={guidePath}>Open the guide</a>
  </div>
</div>

<section class="endings" aria-labelledby="endings">
  <h2 id="endings">Missing an achievement?</h2>
  <EndingTiles {endings} {icons} page={guidePath} />
</section>

<section class="about" aria-labelledby="about">
  <h2 id="about">About this site</h2>
  <p>
    Inspired by classic The Elder Scrolls games, Ardenfall is a first-person, open-world RPG of
    ancient cultures and rival factions. This guide is for the free Demo. The full compendium opens
    after the game is released, which is planned for 25 January 2027.
  </p>
</section>

<style>
  .hero {
    position: relative;
    display: grid;
    align-items: end;
    min-height: min(46rem, calc(100svh - var(--header) - 4rem));
    overflow: hidden;
  }
  .hero img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 25%;
  }
  /* The lower edge sinks into the page colour, which also carries the text. */
  .hero::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      linear-gradient(to top, var(--ground) 0, rgb(15 37 41 / 0%) 45%),
      linear-gradient(to top right, rgb(15 37 41 / 96%) 22%, rgb(15 37 41 / 0%) 52%);
  }
  .lead {
    position: relative;
    z-index: 1;
    max-width: 40rem;
    padding: 2rem var(--gutter) 2.5rem;
  }
  .lead p {
    max-width: 33rem;
    margin-top: 0.75rem;
  }
  .button {
    display: inline-block;
    margin-top: 1.25rem;
    padding: 0.7rem 1.4rem;
    border-radius: 99px;
    background: var(--accent);
    color: var(--ink-dark);
    font-weight: 800;
    text-decoration: none;
  }
  .button:hover {
    background: #ffb09b;
    color: var(--ink-dark);
  }
  .endings,
  .about {
    padding: 2rem var(--gutter);
  }
  .endings {
    max-width: 90rem;
    container-type: inline-size;
  }
  h2 {
    margin-bottom: 1rem;
  }
  .about {
    padding-bottom: 3.5rem;
  }
  .about p {
    max-width: 44rem;
  }

  @media (max-width: 48rem) {
    .hero {
      display: block;
      min-height: 0;
    }
    .hero img {
      position: static;
      height: auto;
    }
    .hero::after {
      background: linear-gradient(to top, var(--ground) 0, rgb(15 37 41 / 0%) 30%);
      inset: 0 0 auto;
      aspect-ratio: 860 / 715;
    }
    .lead {
      margin-top: -2.5rem;
      padding-top: 0;
      padding-bottom: 1rem;
    }
  }
</style>
