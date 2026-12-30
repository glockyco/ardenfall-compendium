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
  import Pieces from "./Pieces.svelte";
  import Standings from "./Standings.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: NonNullable<PageData["all"]> } = $props();

  // Every faction had its part of this page before it got a page of its own.
  onMount(() => {
    const tile = data.tiles.find(({ id }) => location.hash === `#${id}`);
    if (tile) location.replace(tile.href);
  });
</script>

<Head
  title={titled("Factions")}
  description="Factions in {game}, with the reputation levels and their effect on prices."
  path="/factions"
/>

<Page>
  <Title name="Factions" />
  <Opening>
    <p>
      You can't join factions. Quests and some replies change your reputation with them. A better
      reputation lowers the prices of their merchants{data.hasFriends
        ? ", and some people only help you if their faction likes you"
        : ""}.
    </p>
  </Opening>
  <Part id="levels" title="Reputation">
    <Standings steps={data.steps} start={data.start} />
    <div class="tiles"><Cards items={data.tiles} isLarge /></div>
  </Part>
  <Part id="people" title="Personal relationships">
    <p>
      <Pieces
        pieces={[
          {
            text: "Merchants also charge less if they like you personally. What someone thinks of you depends on your Charisma, your clothes and how you have treated them. A crime doesn't change your reputation with their faction, but the people who see it will like you less.",
          },
        ]}
      />
    </p>
    <ChangeRows changes={data.clothes} />
  </Part>
  {#if data.words.length > 0}
    <Part id="words" title="Words of Ardenfall">
      <p>The game explains these words when you point at them in a conversation.</p>
      <dl>
        {#each data.words as { id, name, href, others, meaning, language } (id)}
          <div {id}>
            <dt>
              {#if href}<a {href}>{name}</a>{:else}{name}{/if}
              {#if language}<small>{language}</small>{/if}
            </dt>
            <dd>
              {meaning}
              {#if others.length > 0}<small>Also: {others.join(", ")}</small>{/if}
            </dd>
          </div>
        {/each}
      </dl>
    </Part>
  {/if}
</Page>

<style>
  .tiles {
    margin-top: var(--space-5);
  }
  p {
    max-width: 46rem;
  }
  dl {
    columns: 22rem;
    column-gap: var(--space-5);
    margin-top: var(--space-3);
  }
  dl > div {
    break-inside: avoid;
    padding-bottom: var(--space-3);
  }
  dt {
    font-weight: 800;
  }
  dd {
    margin: 0;
  }
  small {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
  }
  p + :global(div) {
    max-width: 46rem;
    margin-top: var(--space-2);
  }
</style>
