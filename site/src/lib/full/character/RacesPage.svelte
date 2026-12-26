<script lang="ts">
  import type { PageData } from "../../../routes/(full)/races/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { described, titled } from "#lib/build.ts";
  import ListRow from "../ListRow.svelte";
  import Opening from "../Opening.svelte";
  import Page from "../Page.svelte";
  import { iconUrl } from "../pictures.ts";
  import Rows from "../Rows.svelte";
  import Title from "../Title.svelte";
  import { and } from "../words.ts";
  import { statAt } from "./learned.svelte.ts";
  import Rewards from "./Rewards.svelte";

  const { data }: { data: PageData } = $props();
  const opening = $derived(
    `You can play as ${and(
      data.races.map(({ name }) => `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`),
      "or",
    )}. Each race starts with extra points in four skills.`,
  );
</script>

<Head title={titled("Races")} description={described(opening)} path="/races" />

<Page>
  {#snippet above()}
    <header>
      <Title name="Races" />
      <Opening pieces={[{ text: opening }]} />
    </header>
  {/snippet}
  <ul>
    {#each data.races as { name, address, description, figures, skills, rewards } (address)}
      <li id={address}>
        <div class="figures">
          {#each figures as { src, srcset } (src)}
            <span class="sun">
              <img {src} {srcset} sizes="(max-width: 40rem) 42vw, 12rem" alt="" />
            </span>
          {/each}
        </div>
        <h2>{name}</h2>
        <p>{description}</p>
        <Rows>
          {#each skills as { stat, points } (stat)}
            {@const { name: skill, address: at, icon } = statAt(stat)}
            <ListRow
              name={skill}
              href="/character/{at}"
              look={icon ? iconUrl(icon) : ""}
              value="+{points}"
            />
          {/each}
        </Rows>
        {#if rewards.length > 0}
          <div class="rewards"><Rewards {rewards} /></div>
        {/if}
      </li>
    {/each}
  </ul>
</Page>

<style>
  ul {
    /* The rows below a race stand in its column. */
    --columns: 1;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
    column-gap: var(--space-5);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  /* The races share their rows, so that the skills of all begin at one height. */
  li {
    display: grid;
    grid-row: span 5;
    grid-template-rows: subgrid;
    align-content: start;
    margin-bottom: var(--space-5);
  }
  .figures {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
    max-width: 22rem;
  }
  /* They end at the chest, so the picture ends in the round of the sun, as with people in a list. */
  .sun {
    --sun: var(--sun-person);
    position: relative;
    /* As high as the figures, so that the head reaches over the sun. */
    aspect-ratio: 1 / 1.34;
    overflow: hidden;
    border-radius: 0 0 999px 999px;
  }
  .sun::before {
    bottom: 0;
    left: 50%;
    width: 100%;
    translate: -50% 0;
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: 50% 100%;
    filter: drop-shadow(0 0.5rem 0.6rem rgb(24 7 10 / 55%));
  }
  h2 {
    margin-top: var(--space-3);
    font-size: var(--title-3);
  }
  p {
    margin-bottom: var(--space-3);
    color: var(--ink-soft);
  }
  .rewards {
    margin-top: var(--space-3);
  }
</style>
