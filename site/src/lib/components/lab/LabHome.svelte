<script lang="ts">
  import { page } from "$app/state";
  import type { LabHome } from "#lib/full/lab.server.ts";
  import type { MenuEntry } from "../../menu.ts";
  import HomeHero from "../HomeHero.svelte";
  import HomeItems from "../HomeItems.svelte";
  import HomeWorld from "../HomeWorld.svelte";
  import LabQuests from "./LabQuests.svelte";
  import Wide from "./Wide.svelte";

  /** What most players look for in three large tiles, and below them the groups of the menu with the same pictures. */
  const { home, kinds }: { home: LabHome; kinds: readonly MenuEntry[] } = $props();
  const groups = $derived(page.data.lab!.groups);
</script>

<HomeHero />
<div class="home">
  <div class="parts">
    <div class="quests"><LabQuests regions={home.regions} givers={home.givers} /></div>
    <div class="map"><HomeWorld world={home.world} /></div>
    <div class="items"><HomeItems {kinds} /></div>
  </div>
  {#each groups as { name, entries } (name)}
    <section aria-labelledby="home-{name}">
      <h2 id="home-{name}">{name}</h2>
      <ul class:four={entries.length % 4 === 0}>
        {#each entries as entry (entry.href)}
          <li><Wide {entry} isLarge sizes="(max-width: 48rem) 50vw, 30rem" /></li>
        {/each}
      </ul>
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
  .parts,
  ul {
    display: grid;
    gap: var(--space-2);
  }
  h2 {
    margin-bottom: var(--space-3);
    font: var(--font-part);
  }
  ul {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .four {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  li {
    height: clamp(7rem, 16vw, 15rem);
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
  @media (max-width: 47.99rem) {
    ul,
    .four {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
