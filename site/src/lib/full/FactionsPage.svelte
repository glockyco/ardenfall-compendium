<script lang="ts">
  import { onMount } from "svelte";
  import type { PageData } from "../../routes/(full)/factions/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import ChangeRows from "./ChangeRows.svelte";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Standings from "./Standings.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: PageData } = $props();

  // Every faction had its part of this page before it got a page of its own.
  onMount(() => {
    const tile = data.tiles.find(({ id }) => location.hash === `#${id}`);
    if (tile) location.replace(tile.href);
  });
</script>

<Head
  title={titled("Factions")}
  description="What your reputation with the factions in {game} does, and what raises it with each of them."
  path="/factions"
/>

<Page>
  <Title name="Factions" />
  <Opening>
    <p>
      You can't join a faction, but quests and some replies change your reputation with it. The
      better it is, the less its merchants ask{data.hasFriends
        ? ", and some people only help you when their faction likes you"
        : ""}.
    </p>
  </Opening>
  <div class="steps"><Standings steps={data.steps} start={data.start} /></div>
  <div class="tiles"><Cards items={data.tiles} heading="h2" isLarge /></div>
  <Part id="people" title="What one person thinks of you">
    <p>
      Everyone also judges you by your Charisma, by what you did to them and by what you wear. A
      crime counts only with those who see it and doesn't change your reputation with their faction.
    </p>
    <ChangeRows changes={data.clothes} />
  </Part>
</Page>

<style>
  .steps {
    margin-top: var(--space-5);
  }
  .tiles {
    margin-top: var(--space-part);
  }
  p {
    max-width: 46rem;
  }
  p + :global(div) {
    max-width: 46rem;
    margin-top: var(--space-2);
  }
</style>
