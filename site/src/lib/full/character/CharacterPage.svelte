<script lang="ts">
  import { onMount } from "svelte";
  import type { PageData } from "../../../routes/(full)/character/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { character, described, titled } from "#lib/build.ts";
  import { derivedAt } from "../../../../../pipeline/src/rules/scaling.ts";
  import Page from "../Page.svelte";
  import Part from "../Part.svelte";
  import Title from "../Title.svelte";
  import Opening from "../Opening.svelte";
  import { changesOf, shareAt } from "./changes.ts";
  import { isOwn, learnedFor, recall, reset, valueOf } from "./learned.svelte.ts";
  import { gearIn, nextOf } from "./next.ts";
  import { linked } from "../links.ts";
  import Pieces from "../Pieces.svelte";
  import StatSlider from "./StatSlider.svelte";

  const { data }: { data: PageData } = $props();
  onMount(recall);
  const ids = character.stats.map(({ id }) => id);
  const start = character.stats.find(({ startAsMajor }) => startAsMajor !== null)?.startAsMajor;
  type View = PageData["views"][number];
  const attributes = $derived(data.views.filter(({ stat }) => stat.isAttribute));
  const skills = $derived(data.views.filter(({ stat }) => !stat.isAttribute));
  const values = $derived(
    character.derived.map((derived) => ({
      name: derived.name,
      value: `${derivedAt(derived, 1, valueOf)}`,
    })),
  );
  function next(view: View) {
    const at = shareAt(view.stat, character, learnedFor);
    const said = nextOf(view, changesOf(view, character, at, valueOf), valueOf(view.stat.id), at);
    // What else needs the same stands on its own page.
    return said ? said.replace(/ You also need .*$/, "") : view.opening;
  }
</script>

<Head title={titled("Character")} description={described(data.opening)} path="/character" />

{#snippet vitals()}
  <dl>
    {#each values as { name, value } (name)}
      <div>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    {/each}
  </dl>
{/snippet}
{#snippet sliders(views: readonly View[])}
  {#each views as view (view.stat.id)}
    <StatSlider id={view.stat.id}>
      <p><Pieces pieces={linked(next(view), gearIn(view.followers))} /></p>
    </StatSlider>
  {/each}
{/snippet}
{#snippet side()}
  <div class="beside"><Part id="values" title="Level 1">{@render vitals()}</Part></div>
{/snippet}
{#snippet below()}
  <Part id="skills" title="Skills">
    <div class="stats skills" style:--rows={Math.ceil(skills.length / 2)}>
      {@render sliders(skills)}
    </div>
  </Part>
{/snippet}

<Page {side} {below}>
  {#snippet above()}
    <header>
      <Title name="Character" />
      <Opening pieces={[{ text: data.opening }]} />
      <!-- The line is always there, so nothing moves under a slider. -->
      <p class="own">
        {#if isOwn(ids)}
          <button type="button" onclick={() => reset(ids)}>Back to a new character</button>
        {:else}A new character has these values. A major skill starts at {start}.{/if}
      </p>
    </header>
  {/snippet}
  <Part id="attributes" title="Attributes">
    <!-- On a phone, what the attributes change stays in view above them. -->
    <div class="strip">
      <p>Level 1</p>
      {@render vitals()}
    </div>
    <div class="stats">{@render sliders(attributes)}</div>
  </Part>
</Page>

<style>
  .own {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    margin-top: var(--space-1);
    color: var(--ink-soft);
  }
  .stats {
    container-type: inline-size;
    display: grid;
    gap: var(--space-2);
  }
  dl {
    display: grid;
    grid-template-columns: repeat(4, auto);
    justify-content: space-between;
    gap: 0 var(--space-2);
    margin: 0;
  }
  dt {
    color: var(--ink-soft);
    font-size: var(--text-small);
    line-height: 1.3;
  }
  dd {
    margin: 0;
    font-size: var(--title-3);
    font-weight: 800;
    line-height: 1.2;
  }
  /* The strip says the same there. */
  :global(.side:has(> .text > .beside)) {
    display: none;
  }
  .strip {
    position: sticky;
    top: var(--header);
    z-index: 1;
    margin-bottom: var(--space-2);
    padding-block: var(--space-1);
    border-bottom: 1px solid var(--line);
    background: var(--ground);
  }
  .strip p {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  button {
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--link);
    font: inherit;
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }
  button:hover {
    color: var(--beam);
  }
  @media (min-width: 62.01rem) {
    :global(.side:has(> .text > .beside)) {
      display: block;
    }
    .strip {
      display: none;
    }
    /* Down the first column and then down the second one, as a list is read. */
    .skills {
      grid-template-rows: repeat(var(--rows), auto);
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
      column-gap: var(--space-5);
    }
  }
</style>
