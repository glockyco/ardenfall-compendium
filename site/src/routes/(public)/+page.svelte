<script lang="ts">
  import Doors from "#lib/components/Doors.svelte";
  import Head from "#lib/components/Head.svelte";
  import HomeHero from "#lib/components/HomeHero.svelte";
  import HomeKinds from "#lib/components/HomeKinds.svelte";
  import HomeQuests from "#lib/components/HomeQuests.svelte";
  import HomeWorld from "#lib/components/HomeWorld.svelte";
  import { game, isDemo } from "#lib/build.ts";
  import { origin, siteName } from "#lib/site.ts";

  const { data } = $props();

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
  title="{siteName} - Wiki & Interactive Map"
  description="A fan-made wiki and interactive map for {isDemo
    ? game
    : 'Ardenfall'}. Look up items, creatures and quests, or plan your character."
  path="/"
/>

<HomeHero />
<div class="doors">
  <div class="left">
    <HomeQuests quests={data.quests} />
    <Doors doors={data.doors} />
  </div>
  <HomeWorld world={data.world} />
</div>
<HomeKinds parts={data.parts} />

<style>
  .doors,
  .left {
    display: grid;
    gap: var(--space-2);
  }
  .doors {
    padding: 0 var(--sides) var(--space-2);
  }
  /* On a phone the map comes before what fewer readers look for. */
  @media (max-width: 62rem) {
    .left {
      display: contents;
    }
    .left > :global(ul) {
      order: 1;
    }
  }
  @media (min-width: 62.01rem) {
    .doors {
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    }
    /* The map is as high as the world is long, and the rest shares that height. */
    .left {
      grid-template-rows: minmax(0, 1fr) auto;
    }
  }
</style>
