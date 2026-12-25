<script lang="ts">
  import type { PageData } from "../../routes/(full)/factions/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import Chips from "./Chips.svelte";
  import Faces from "./Faces.svelte";
  import type { Change } from "./factions.server.ts";
  import Icon from "./Icon.svelte";
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import Opening from "./Opening.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Rows from "./Rows.svelte";
  import Standings from "./Standings.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: PageData } = $props();
</script>

<Head
  title={titled("Factions")}
  description="What a good reputation with each faction in {game} brings you, and what raises it."
  path="/factions"
/>

{#snippet changes(list: readonly Change[])}
  <Rows wide>
    {#each list as { id, kind, name, href, pieces, points } (id)}
      <ListRow {name} {href} value={points} lines={pieces.length > 0 ? [pieces] : []}>
        {#snippet mark()}<KindIcon id={kind} />{/snippet}
      </ListRow>
    {/each}
  </Rows>
{/snippet}

<header>
  <Title name="Factions" />
  <Opening>
    <p>
      Quests and answers change what a faction thinks of you. The more it likes you, the less its
      traders ask: {-data.best.prices}% less when you become {data.best.name}. Once you are
      {data.worst.name}, they ask at least {data.worst.prices}% more, and its people won't even talk
      to you unless a quest needs them.
    </p>
  </Opening>
  <div class="steps"><Standings steps={data.steps} /></div>
  <p class="person">
    One person can think better or worse of you than the rest. Your Charisma, what you did to them
    and what you wear count too.
  </p>
  <More title="Clothing that changes your reputation">
    <Rows wide>
      {#each data.clothes as { id, pieces, points } (id)}
        <li class="clothes"><span><Pieces {pieces} /></span><b>{points}</b></li>
      {/each}
    </Rows>
  </More>
  {#if data.factions.length > 1}
    <Chips
      label="On this page"
      chips={data.factions.map(({ address, name }) => ({ href: `#${address}`, title: name }))}
    />
  {/if}
</header>

<div class="factions">
  {#each data.factions as { address, name, icon, opening, cards, traders, outsiders, raises, lowers } (address)}
    <section aria-labelledby={address}>
      <h2 id={address}><Icon src={icon} size={72} />{name}</h2>
      {#if opening.length > 0}<p class="where"><Pieces pieces={opening} /></p>{/if}
      {#if cards.length > 0}<div class="cards"><Cards items={cards} isFlat /></div>{/if}
      {#if traders.length > 0}
        <Part title="Its merchants" level="h3">
          <div class="faces"><Faces faces={traders} /></div>
        </Part>
      {/if}
      {#if outsiders.length > 0}<p class="outside"><Pieces pieces={outsiders} /></p>{/if}
      <Part title="What raises it" level="h3">{@render changes(raises)}</Part>
      {#if lowers.length > 0}
        <More title="What lowers it">{@render changes(lowers)}</More>
      {/if}
    </section>
  {/each}
</div>

<style>
  header {
    padding: var(--space-4) var(--sides) var(--space-part);
  }
  .steps {
    margin-top: var(--space-4);
  }
  .person {
    max-width: 46rem;
    margin-top: var(--space-4);
  }
  .clothes {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    max-width: 46rem;
    padding: 0.375rem 0;
  }
  .factions {
    display: grid;
    gap: var(--space-part) var(--space-6);
    padding: 0 var(--sides) var(--space-part);
  }
  h2 {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 4.5rem;
    font-size: var(--title-part);
    line-height: 1;
    scroll-margin-top: calc(var(--header) + 1rem);
  }
  .where {
    margin-top: var(--space-2);
  }
  .cards {
    margin-top: var(--space-3);
  }
  .faces {
    margin-top: var(--space-2);
  }
  .factions section > h2 + :global(section:not(:first-child)) {
    margin-top: var(--space-3);
  }
  .outside {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  @media (min-width: 62.01rem) {
    .factions {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    /* A site with one faction doesn't stretch it over the page. */
    section:only-child {
      grid-column: 1;
    }
  }
  @media (max-width: 40rem) {
    .factions {
      row-gap: var(--space-5);
    }
    /* A long name keeps to one line beside its icon. */
    h2 {
      min-height: 3.5rem;
      font-size: var(--title-3);
    }
    h2 > :global(img) {
      width: 3.5rem;
      height: 3.5rem;
    }
    section > :global(section:not(:first-child)) {
      margin-top: var(--space-3);
    }
  }
</style>
