<script lang="ts">
  import Doors from "#lib/components/Doors.svelte";
  import Head from "#lib/components/Head.svelte";
  import HomeHero from "#lib/components/HomeHero.svelte";
  import HomeKinds from "#lib/components/HomeKinds.svelte";
  import HomeQuest from "#lib/components/HomeQuest.svelte";
  import { isDemo } from "#lib/build.ts";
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
  title="{siteName}: fan-made wiki, guides, and map"
  description={isDemo
    ? "Fan-made Ardenfall wiki: a map of the Demo, its people, creatures and items, and guides to the Demo, Between a rock and a hard place and A Lantern for the Sea."
    : "Fan-made Ardenfall wiki: a map of the world, its people, creatures and items, and all quests."}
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
