<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import HomeDoors from "#lib/components/HomeDoors.svelte";
  import HomeHero from "#lib/components/HomeHero.svelte";
  import HomeItems from "#lib/components/HomeItems.svelte";
  import HomeQuests from "#lib/components/HomeQuests.svelte";
  import HomeWorld from "#lib/components/HomeWorld.svelte";
  import { game, isDemo } from "#lib/build.ts";
  import { useDraft } from "#lib/components/lab/draft.svelte.ts";
  import LabHome from "#lib/components/lab/LabHome.svelte";
  import { origin, siteName } from "#lib/site.ts";

  const { data } = $props();
  const draft = useDraft();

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

{#if draft.now !== "now"}<LabHome home={data.labHome} kinds={data.kinds} />{:else}
  <HomeHero />
  <div class="home">
    <div class="quests"><HomeQuests givers={data.givers} /></div>
    <div class="map"><HomeWorld world={data.world} /></div>
    <div class="items"><HomeItems kinds={data.kinds} /></div>
    <div class="doors"><HomeDoors doors={data.doors} /></div>
  </div>
{/if}

<style>
  .home {
    /* How far the headings of the large tiles stand from their edges. */
    --inset: var(--space-3);
    display: grid;
    gap: var(--space-2);
    padding: 0 var(--sides) calc(var(--space-5) + var(--brush));
  }
  .quests {
    grid-area: quests;
  }
  .map {
    grid-area: map;
  }
  .items {
    grid-area: items;
  }
  .doors {
    grid-area: doors;
  }
  .home {
    grid-template: "quests" "map" "items" "doors" / minmax(0, 1fr);
  }
  /* The map is as high as the world is long, and what stands beside it shares that height. */
  @media (min-width: 48rem) {
    .home {
      --inset: var(--space-4);
      grid-template:
        "quests map" minmax(0, 1fr)
        "doors map" auto
        "items items" auto / minmax(0, 7fr) minmax(21.5rem, 5fr);
    }
  }
  @media (min-width: 75.01rem) {
    .home {
      grid-template:
        "quests map" minmax(0, 1fr)
        "items map" auto
        "doors doors" auto / minmax(0, 7fr) minmax(0, 5fr);
    }
  }
</style>
