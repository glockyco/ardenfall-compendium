<script lang="ts">
  import { page } from "$app/state";
  import CreaturePoster from "#lib/components/CreaturePoster.svelte";
  import EndingTiles from "#lib/components/EndingTiles.svelte";
  import HomeMap from "#lib/components/HomeMap.svelte";
  import HomeParts from "#lib/components/HomeParts.svelte";
  import Head from "#lib/components/Head.svelte";
  import MenuTile from "#lib/components/MenuTile.svelte";
  import { isDemo } from "#lib/build.ts";
  import Cards from "#lib/full/Cards.svelte";
  import { endings } from "#lib/guide/content.ts";
  import { intro } from "#lib/guide/demo.ts";
  import { icons } from "#lib/guide/icons.ts";
  import { picture } from "#lib/pictures.ts";
  import { demoPath, demoUrl, discordUrl, guidePath, origin, siteName } from "#lib/site.ts";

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
  const character = $derived(
    page.data.menu?.groups.find(({ id }) => id === "character")?.entries ?? [],
  );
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
    <!-- It opens the window of the search in the header, also before the scripts run. -->
    <button type="button" class="search" command="show-modal" commandfor="search">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M15 15l6 6" />
      </svg>
      Search for an item, a person or a place
    </button>
  </div>
</section>

<section aria-labelledby="quests">
  <div class="head">
    <h2 id="quests">Quests</h2>
    <a class="button quiet" href="/quests">All quests</a>
  </div>
  <div class="event brushed">
    <div class="stage"><CreaturePoster level="h3" /></div>
  </div>
  <div class="ways">
    <p>
      A Giant Creature is stuck in the pass between Bisawa and Akaga. The quest has five endings.
    </p>
    <div class="tiles"><EndingTiles {endings} {icons} page={guidePath} hrefs={data.endings} /></div>
    {#if data.quests.lantern}
      {@const { name, href, scene } = data.quests.lantern}
      <a class="lantern" {href}>
        <img
          src={scene.src}
          srcset={scene.srcset}
          sizes="92vw"
          alt="The glowing blue jellyfish in the Bubbledew Cavern"
          loading="lazy"
          decoding="async"
        />
        <h3>{name}</h3>
      </a>
    {/if}
    {#if data.quests.others.length > 0}<Cards items={data.quests.others} />{/if}
  </div>
</section>

{#if data.guide}
  <section class="guide" aria-labelledby="guide">
    <a class="scene" href={demoPath} tabindex="-1" aria-hidden="true">
      <img
        src={data.guide.scene.src}
        srcset={data.guide.scene.srcset}
        sizes="(max-width: 62rem) 92vw, 55vw"
        alt=""
        loading="lazy"
        decoding="async"
      />
    </a>
    <div>
      <h2 id="guide"><a href={demoPath}>Demo guide</a></h2>
      <p>{intro}</p>
      <ol style:--rows={Math.ceil(data.guide.parts.length / 2)}>
        {#each data.guide.parts as { id, number, title } (id)}
          <li>
            {#if number}<b>{number}</b>{/if}
            <a href="{demoPath}#{id}">{title}</a>
          </li>
        {/each}
      </ol>
    </div>
    <div class="asked"><Cards items={data.guide.asked} isLarge /></div>
  </section>
{/if}

{#if data.map}<HomeMap map={data.map} />{/if}

<HomeParts parts={data.parts} />

{#if character.length > 0}
  <section class="character" aria-labelledby="character">
    <h2 id="character">Character</h2>
    <ul>
      {#each character as entry (entry.href)}
        <li><MenuTile {entry} isHere={false} sizes="(max-width: 40rem) 92vw, 30rem" /></li>
      {/each}
    </ul>
  </section>
{/if}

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
      <p>The Demo is free on Steam.</p>
      {#if isDemo}
        <p>
          Early Access is planned for 25 January 2027. Pages about the full game will be added after
          that.
        </p>
      {/if}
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

  .search {
    display: flex;
    flex: 1 1 100%;
    align-items: center;
    gap: 0.75rem;
    min-height: 3.25rem;
    padding: 0 1.25rem;
    border: 0;
    background: var(--panel-raised);
    clip-path: var(--chipped);
    color: var(--ink-soft);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .search:hover {
    color: var(--beam);
  }
  .search:focus-visible {
    outline-offset: -4px;
  }
  /* Without scripts there is no search. */
  :global(.scriptless) .search {
    display: none;
  }
  @media (scripting: none) {
    .search {
      display: none;
    }
  }
  .search svg {
    flex: none;
    width: 1.375rem;
    height: 1.375rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.7;
  }

  .guide,
  .head,
  .ways,
  .character {
    padding: var(--space-5) var(--sides);
  }
  h2 {
    font-size: var(--title-2);
    line-height: 1;
  }
  h2 a {
    color: var(--ink);
    text-decoration: none;
  }
  h2 a:hover {
    color: var(--beam);
  }
  /* The columns of `Page`: seven of twelve for the picture, five for the text. */
  .guide {
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  .guide p,
  .ways > p {
    margin-top: var(--space-2);
    font-size: var(--text-lead);
    line-height: 1.4;
  }
  .scene img {
    display: block;
    width: 100%;
    height: 100%;
    aspect-ratio: 2;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  ol {
    display: grid;
    /* Down the first column and on in the second, with the numbers of both on one line. */
    grid: repeat(var(--rows), auto) / auto-flow minmax(0, 1fr);
    column-gap: var(--space-4);
    margin-top: var(--space-3);
  }
  ol li {
    display: grid;
    grid-template-columns: 1.75rem 1fr;
    gap: 0.6rem;
    align-items: center;
  }
  /* The same numbers stand on the map of the guide. */
  ol b {
    display: grid;
    place-items: center;
    height: 1.75rem;
    border-radius: 50%;
    background: var(--ink);
    color: var(--ink-dark);
    font-weight: 800;
    line-height: 1;
  }
  ol a {
    grid-column: 2;
    padding: 0.45rem 0;
    line-height: 1.2;
  }
  @media (min-width: 62.01rem) {
    .guide {
      grid-template-columns: repeat(12, minmax(0, 1fr));
      align-items: center;
    }
    .guide > a {
      grid-column: span 7;
      align-self: stretch;
    }
    .guide > div {
      grid-column: span 5;
    }
    .guide > .asked {
      grid-column: 1 / -1;
    }
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
    padding-bottom: calc(var(--space-3) + var(--brush));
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
  .ways {
    display: grid;
    gap: var(--space-5);
    padding-top: var(--space-3);
  }
  .ways > p {
    max-width: 44rem;
    margin: 0 auto;
    text-align: center;
    text-wrap: balance;
  }
  .tiles {
    container-type: inline-size;
  }
  .lantern {
    position: relative;
    display: block;
    aspect-ratio: 3.2;
    overflow: hidden;
    clip-path: var(--chipped);
    color: var(--ink);
  }
  .lantern img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 62%;
    transition: filter var(--calm);
  }
  .lantern:hover img {
    filter: brightness(1.15);
  }
  .lantern::after {
    content: "";
    position: absolute;
    inset: 40% 0 0;
    background: linear-gradient(transparent, rgb(24 7 10 / 82%));
  }
  .lantern h3 {
    position: absolute;
    left: var(--space-3);
    bottom: var(--space-3);
    z-index: 1;
    font: 700 var(--title-part) / 1 var(--display);
  }

  .character ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(12rem, 45%), 1fr));
    gap: 0.375rem;
    margin-top: var(--space-4);
    --tile-name: var(--title-3);
  }
  /* Two to a line on a phone, and nobody alone in half of one. */
  @media (max-width: 40rem) {
    .character li:last-child:nth-child(odd) {
      grid-column: 1 / -1;
    }
  }
  .character li {
    height: clamp(12rem, 20vw, 17rem);
  }

  .demo picture img {
    width: 100%;
    height: auto;
    max-height: 34rem;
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
  .demo .buttons {
    margin-top: var(--space-4);
  }
  .demo h2 {
    font-size: var(--title-1);
  }
  .demo p {
    margin-bottom: var(--space-2);
    font-size: var(--text-lead);
    line-height: 1.4;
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
    .demo > .brushed {
      grid-template-columns: minmax(0, 1fr);
    }
    .lantern {
      aspect-ratio: 1.6;
    }
  }
</style>
