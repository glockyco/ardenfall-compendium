<script lang="ts">
  import { onMount } from "svelte";
  import { textAt } from "../../../../pipeline/src/rules/scaling.ts";
  import type { PageData } from "../../routes/(full)/factions/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import { shareFor, statsOf } from "./character/learned.svelte.ts";
  import { scaleIn } from "./character/steps.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import { likedFor } from "./liking.ts";
  import ListRow from "./ListRow.svelte";
  import Opening from "./Opening.svelte";
  import OpinionShares from "./OpinionShares.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Rows from "./Rows.svelte";
  import Sides from "./Sides.svelte";
  import Standings from "./Standings.svelte";
  import Title from "./Title.svelte";
  import WornSets from "./WornSets.svelte";

  const { data }: { data: NonNullable<PageData["all"]> } = $props();

  const stats = $derived(statsOf(data.likings.flatMap(({ effect }) => scaleIn(effect) ?? [])));

  // Every faction had its part of this page before it got a page of its own.
  onMount(() => {
    const tile = data.tiles.find(({ id }) => location.hash === `#${id}`);
    if (tile) location.replace(tile.href);
  });
</script>

<Head
  title={titled("Factions")}
  description="The {data.tiles
    .length} factions of {game}. Merchants charge less if they like you, and people who despise you won't talk or trade with you."
  path="/factions"
/>

<Page>
  <Title name="Factions" />
  <Opening>
    <p>You can't join a faction. Quests and some replies change your reputation with it.</p>
  </Opening>
  <div class="tiles"><Cards items={data.tiles} isLarge heading="p" /></div>
  <Part id="people" title="People's opinion of you">
    <p>
      Merchants charge less if they like you. In a conversation, hover over the symbol beside
      someone's name to see what they think of you.
    </p>
    <OpinionShares shares={data.shares} />
    <div class="sum">
      <Part id="levels" title="Levels of reputation" level="h3">
        <Standings steps={data.steps} start={data.start} />
      </Part>
    </div>
  </Part>
  {#if data.sets.length > 0}
    <Part id="clothes" title="Clothes">
      <p>One piece of a set has the full effect.</p>
      <WornSets sets={data.sets} />
    </Part>
  {/if}
  {#if data.likings.length > 0}
    <Part id="liked" title="Items that make people like you">
      <YourCharacter {stats} />
      <Rows>
        {#each data.likings as { name, href, look, effect, level, way } (href)}
          {@const { points, seconds } = likedFor(textAt(effect, shareFor))!}
          <ListRow
            {name}
            {href}
            look={look ?? ""}
            value="+{points}"
            lines={[
              [
                {
                  text:
                    seconds === null
                      ? "Everyone, while you wear it"
                      : `The target${level ? `, up to level ${level}` : ""}, for ${seconds} s`,
                },
              ],
              way,
            ]}
          />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if data.sides.length > 0}
    <Part id="sides" title="Quests that exclude each other">
      <p>If you complete one of these quests, you can't complete the other.</p>
      <Sides sides={data.sides} />
    </Part>
  {/if}
</Page>

<style>
  .tiles {
    margin-top: var(--space-5);
  }
  .sum {
    margin-top: var(--space-5);
  }
  p {
    max-width: 46rem;
  }
</style>
