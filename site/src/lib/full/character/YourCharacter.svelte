<script lang="ts">
  import { onMount } from "svelte";
  import type { SkillTable } from "../facts.ts";
  import StatSlider from "./StatSlider.svelte";
  import Table from "../Table.svelte";
  import { and } from "../words.ts";
  import { isOwn, recall, reset, statAt, valueOf } from "./learned.svelte.ts";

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
  let isReady = $state(false);
  onMount(() => {
    recall();
    isReady = true;
  });
  const whom = $derived(and(stats.map((id) => `${statAt(id).name} ${valueOf(id)}`)));
  const skill = $derived(stats.map(statAt).find(({ startAsMajor }) => startAsMajor !== null));
</script>

<div class="character">
  {#if isReady}
    <details>
      <summary><span>With <b>{whom}</b></span> <u>Change</u></summary>
      <div class="panel" class:both={steps}>
        <div class="stats">
          {#each stats as id (id)}
            <StatSlider {id} />
          {/each}
          <p>
            {#if isOwn(stats)}
              <button type="button" onclick={() => reset(stats)}>Back to a new character</button>
            {:else if skill}
              A new character has {skill.name}
              {skill.start}, or {skill.startAsMajor} as a major skill.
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
                    note: step === now ? (isOwn([by]) ? "you" : "new") : null,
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
    </details>
  {:else}
    <p class="line"><span>With <b>{whom}</b></span></p>
  {/if}
</div>

<style>
  .character {
    container-type: inline-size;
    margin-top: var(--space-2);
  }
  summary,
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 0.75rem;
    min-height: 2.75rem;
  }
  summary {
    width: fit-content;
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  span {
    color: var(--ink-soft);
  }
  b {
    color: var(--ink);
    font-weight: 800;
  }
  u {
    color: var(--link);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
  }
  summary:hover u {
    color: var(--beam);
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
  .steps :global(table) {
    margin-block: var(--space-1) var(--space-2);
  }
  @container (min-width: 40rem) {
    .both {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      column-gap: var(--space-5);
    }
  }
</style>
