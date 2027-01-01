<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import HomeHero from "#lib/components/HomeHero.svelte";
  import HomeItems from "#lib/components/HomeItems.svelte";
  import HomeQuests from "#lib/components/HomeQuests.svelte";
  import HomeWorld from "#lib/components/HomeWorld.svelte";
  import MenuTiles from "#lib/components/MenuTiles.svelte";
  import { game, isDemo } from "#lib/build.ts";
  import { origin, siteName } from "#lib/site.ts";

  const { data } = $props();
  const items = $derived(data.menu.groups.find(({ id }) => id === "items")!.entries.filter(({ href }) => href !== "/items")); // prettier-ignore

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

<HomeHero start={data.start} />
<div class="home">
  <div class="parts">
    <div class="quests"><HomeQuests regions={data.regions} givers={data.givers} /></div>
    <div class="map"><HomeWorld world={data.world} /></div>
    <div class="items"><HomeItems kinds={items} /></div>
  </div>
  <!-- The same groups as in the menu, so that a page has one name and one picture. -->
  {#each data.menu.groups.filter(({ id }) => id !== "items") as { id, name, entries } (id)}
    <section aria-labelledby="home-{id}">
      <h2 id="home-{id}">{name}</h2>
      <!-- On a phone a little less than their width, which stays sharp and saves a tenth of the first load. -->
      <MenuTiles {entries} isLarge sizes="(max-width: 48rem) 40vw, 30rem" />
    </section>
  {/each}
</div>

<style>
  .home {
    --inset: var(--space-3);
    --map-top: calc(var(--inset) + 2.6rem);
    display: grid;
    gap: var(--space-5);
    padding: 0 var(--sides) calc(var(--space-5) + var(--brush));
  }
  .parts {
    display: grid;
    gap: var(--space-2);
  }
  h2 {
    margin-bottom: var(--space-3);
    font: var(--font-part);
  }
  section {
    --tile: clamp(7rem, 16vw, 15rem);
  }
  @media (min-width: 48rem) {
    .parts {
      grid-template:
        "quests map" minmax(0, 1fr)
        "items map" auto / minmax(0, 1fr) minmax(18rem, 33%);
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
  }
  @media (min-width: 48rem) and (max-width: 75rem) {
    .parts {
      grid-template: "quests map" auto "items items" auto / minmax(0, 1fr) minmax(0, 1fr);
    }
  }
  @media (min-width: 75.01rem) {
    .home {
      --inset: var(--space-4);
    }
  }
</style>
