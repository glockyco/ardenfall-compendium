<script lang="ts">
  import Doors from "#lib/components/Doors.svelte";
  import Head from "#lib/components/Head.svelte";
  import HomeHero from "#lib/components/HomeHero.svelte";
  import HomeKinds from "#lib/components/HomeKinds.svelte";
  import HomeQuest from "#lib/components/HomeQuest.svelte";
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
  <HomeQuest hrefs={data.endings} />
  <Doors doors={data.doors} />
</div>
<HomeKinds parts={data.parts} />

<style>
  .doors {
    display: grid;
    gap: var(--space-2);
    padding: 0 var(--sides) var(--space-2);
  }
  @media (min-width: 62.01rem) {
    .doors {
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
      min-height: 36rem;
    }
  }
</style>
