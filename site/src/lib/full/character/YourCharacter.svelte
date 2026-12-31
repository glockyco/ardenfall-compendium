<script lang="ts">
  import { onMount } from "svelte";
  import { character } from "#lib/build.ts";
  import type { SkillTable } from "../facts.ts";
  import Pieces from "../Pieces.svelte";
  import StatSlider from "./StatSlider.svelte";
  import Table from "../Table.svelte";
  import { and } from "../words.ts";
  import { isMoved, isOwn, recall, reset, startOf, statAt, valueOf } from "./learned.svelte.ts";

  interface Props {
    /** The attributes and skills that the numbers below follow, by their ids. */
    stats: readonly string[];
    /** How the numbers go on with the skill, which is one of the stats. */
    steps?:
      { skill: string; title: string; table: SkillTable; note?: string | undefined } | undefined;
  }
  /**
   * For whom the numbers of the page are. It opens the sliders that change them on the whole site, and shows beside
   * them how the numbers go on.
   */
  const { stats, steps }: Props = $props();
  /** More of them than this would fill lines before the list begins. The sliders name them all. */
  const NAMED = 5;
  let isReady = $state(false);
  let isOpen = $state(false);
  const uid = $props.id();
  onMount(() => {
    recall();
    isReady = true;
  });
  const whom = $derived([{ text: and(stats.map((id) => `${statAt(id).name} ${valueOf(id)}`)) }]);
  const skill = $derived(stats.map(statAt).find(({ startAsMajor }) => startAsMajor !== null));
</script>

<div class="character">
  <!-- The names in it are links, which can't stand in the summary of a fold. -->
  <div class="line">
    {#if stats.length > NAMED}<p>The numbers are for your character.</p>
    {:else}<p>Your character: <b><Pieces pieces={whom} /></b></p>{/if}
    <button
      class="change opens"
      class:waiting={!isReady}
      type="button"
      aria-expanded={isOpen}
      aria-controls={uid}
      onclick={() => (isOpen = !isOpen)}
    >
      Change
    </button>
  </div>
  {#if isOpen}
    <div id={uid} class="panel" class:both={steps}>
      <div class="stats">
        {#each stats as id (id)}
          <StatSlider {id} />
        {/each}
        <p>
          {#if isMoved(stats)}
            <button type="button" onclick={() => reset(stats)}>Reset to starting values</button>
          {:else if skill && !isOwn(stats)}
            {skill.name} starts at {startOf(skill.id)}, or at {startOf(skill.id) +
              character.beginning.major} as a major skill.
          {/if}
        </p>
      </div>
      {#if steps}
        {@const { skill: by, title, table, note } = steps}
        {@const now = valueOf(by)}
        <div class="steps">
          <p>{title}</p>
          <Table
            title={statAt(by).name}
            columns={table.columns.map((label) => ({ label }))}
            groups={[
              {
                id: "steps",
                rows: table.rows.map(({ skill: step, cells }) => ({
                  id: `step-${step}`,
                  name: `${step}`,
                  note: step === now ? (isOwn([by]) ? "you" : "start") : null,
                  cells,
                })),
              },
            ]}
            chosen="step-{now}"
            isShort
          />
          {#if note}<p>{note}</p>{/if}
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .character {
    container-type: inline-size;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--space-2);
    min-height: 2.75rem;
  }
  /* On a phone the button stands below, and the text keeps its space from what is above both. */
  .line p {
    padding-block: var(--space-2);
    color: var(--ink-soft);
    font: var(--font-small);
  }
  b {
    color: var(--ink);
  }
  .stats {
    display: grid;
    align-content: start;
    gap: var(--space-1);
  }
  .panel {
    display: grid;
    gap: var(--space-4);
    margin-block: var(--space-1) var(--space-2);
    padding: var(--space-3);
    background: var(--panel);
    clip-path: var(--chipped);
  }
  .steps {
    --lit: var(--panel-raised);
  }
  .panel p {
    color: var(--ink-soft);
    font: var(--font-small);
  }
  button {
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--link);
    font: var(--font-small);
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    text-decoration-line: underline;
    cursor: pointer;
  }
  button:hover {
    color: var(--beam);
  }
  .steps :global(table) {
    margin-block: var(--space-1) var(--space-2);
  }
  /* It holds its place until it works. Else the page grows after Back has scrolled to where the reader was. */
  .waiting {
    visibility: hidden;
  }
  @media (scripting: none) {
    .change {
      display: none;
    }
  }
  /* On a phone the panel reaches into the edge of the page. Its text keeps the line of the page, and its table gets room. */
  @container (max-width: 30rem) {
    .panel {
      margin-inline: calc(-1 * var(--space-2));
      padding-inline: var(--space-2);
    }
  }
  @container (min-width: 40rem) {
    .both {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      column-gap: var(--space-5);
    }
  }
</style>
