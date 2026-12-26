<script lang="ts">
  import { onMount } from "svelte";
  import type { PageData } from "../../../routes/(full)/character/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { character, described, game, titled } from "#lib/build.ts";
  import { derivedAt } from "../../../../../pipeline/src/rules/scaling.ts";
  import Opening from "../Opening.svelte";
  import Page from "../Page.svelte";
  import Part from "../Part.svelte";
  import Title from "../Title.svelte";
  import { changesOf, shareAt } from "./changes.ts";
  import { groupTitles } from "./groups.ts";
  import { isOwn, learnedFor, recall, reset, valueOf } from "./learned.svelte.ts";
  import { gearIn, nextOf } from "./next.ts";
  import { linked } from "../links.ts";
  import Pieces from "../Pieces.svelte";
  import { higherStart, together } from "./starts.ts";
  import StatSlider from "./StatSlider.svelte";

  const { data }: { data: PageData } = $props();
  onMount(recall);
  type View = PageData["views"][number];
  const ids = character.stats.map(({ id }) => id);
  const attributes = $derived(data.views.filter(({ stat }) => stat.isAttribute));
  const groups = $derived(
    groupTitles
      .map((title) => ({
        title,
        views: data.views.filter((view) => !view.stat.isAttribute && view.group === title),
      })) // prettier-ignore
      .filter(({ views }) => views.length > 0),
  );
  const values = $derived(
    character.derived.map((derived) => ({
      name: derived.name,
      value: `${derivedAt(derived, 1, valueOf)}`,
    })),
  );
  const spread = $derived(
    attributes.reduce((sum, { stat }) => sum + valueOf(stat.id) - data.points.base, 0),
  );
  const changesFor = (view: View) =>
    changesOf(view, character, shareAt(view.stat, character, learnedFor), valueOf);
  const next = (view: View) =>
    nextOf(view, changesFor(view), valueOf(view.stat.id), character, shareAt(view.stat, character, learnedFor)) ?? view.opening; // prettier-ignore
  const higher = (view: View) =>
    higherStart(view.stat.id, valueOf(view.stat.id), character, valueOf);
  /** What the reader's points open already, in the form of what comes next. */
  const open = (view: View) =>
    [...Map.groupBy(view.checks.filter(({ points }) => points <= valueOf(view.stat.id)), ({ points }) => points)] // prettier-ignore
      .map(([points, own]) => `At ${points}: ${own.map(({ thing }) => thing).join(", ")}`);
</script>

<Head
  title={titled("Character")}
  description={described(
    `A new character spreads ${data.points.count} points over the attributes. ${data.rises.skills}`,
  )}
  path="/character"
/>

<Page>
  {#snippet above()}
    <header>
      <div class="title">
        <Title name="Character" />
        <button type="button" disabled={!isOwn(ids)} onclick={() => reset(ids)}>Reset</button>
      </div>
      <Opening
        pieces={[
          {
            text: "Set your attributes and skills, and every item and spell shows the numbers for your character.",
          },
        ]}
      />
    </header>
  {/snippet}
  <!-- What the choices below change stays in view. -->
  <dl class="bar">
    {#each values as { name, value } (name)}
      <div>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    {/each}
    <div>
      <dt>Attributes</dt>
      <dd>{spread}/{data.points.count}</dd>
    </div>
  </dl>
  <Part id="attributes" title="Attributes">
    <p class="lead">
      Each one starts at {data.points.base}, and you spread {data.points.count} points. {data.rises
        .attributes}
      {#if data.points.enough !== null}Nothing in {game} needs more than {data.points.enough}, and {data
          .points.enough} in each of them takes {(data.points.enough - data.points.base) *
          attributes.length}.{/if}
    </p>
    <div class="stats">
      {#each attributes as view (view.stat.id)}
        <StatSlider id={view.stat.id}>
          {#each open(view) as line (line)}<p class="open">{line}</p>{/each}
          {#each together([next(view), higher(view)]) as line (line)}
            <p><Pieces pieces={linked(line, gearIn(view.followers))} /></p>
          {/each}
        </StatSlider>
      {/each}
    </div>
  </Part>
  <Part id="skills" title="Skills">
    <p class="lead">
      A skill starts with half of its attribute, and a major skill with {character.beginning.major} more.
      {data.rises.skills}
    </p>
    {#each groups as { title, views } (title)}
      <Part level="h3" {title}>
        <div class="stats">
          {#each views as view (view.stat.id)}
            <StatSlider id={view.stat.id}>
              {#each open(view) as line (line)}<p class="open">{line}</p>{/each}
              <p><Pieces pieces={linked(next(view), gearIn(view.followers))} /></p>
            </StatSlider>
          {/each}
        </div>
      </Part>
    {/each}
  </Part>
</Page>

<style>
  .lead {
    max-width: 42rem;
    margin-bottom: var(--space-3);
    color: var(--ink-soft);
  }
  .open {
    color: var(--ink);
  }
  .stats {
    container-type: inline-size;
    display: grid;
    gap: var(--space-2) var(--space-5);
  }
  .title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .bar {
    position: sticky;
    top: var(--header);
    z-index: 1;
    display: flex;
    justify-content: space-between;
    gap: 0 var(--space-3);
    margin: 0;
    padding-block: var(--space-2) var(--space-1);
    border-bottom: 1px solid var(--line);
    background: var(--ground);
  }
  .bar + :global(section) {
    margin-top: var(--space-4);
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
  button {
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--link);
    font: inherit;
    text-decoration-line: underline;
    cursor: pointer;
  }
  button:disabled {
    visibility: hidden;
  }
  button:hover {
    color: var(--beam);
  }
  @media (max-width: 62rem) {
    .bar {
      gap: 0 var(--space-2);
    }
    dd {
      font-size: var(--text);
    }
  }
  @media (min-width: 62.01rem) {
    .stats {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .bar > div {
      display: flex;
      align-items: baseline;
      gap: var(--space-2);
    }
  }
</style>
