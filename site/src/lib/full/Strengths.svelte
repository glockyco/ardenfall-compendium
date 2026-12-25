<script lang="ts">
  import Pieces from "./Pieces.svelte";
  import type { Row } from "./rows.ts";
  import Show from "./Show.svelte";
  import type { Strength } from "./spells.server.ts";
  import Tag from "./Tag.svelte";

  interface Props {
    list: readonly Strength[];
    /** What the skill is called, such as `Elemental Magic`. */
    skill: string | null;
    /** The marks on the map, by the id of the strength. */
    marks: ReadonlyMap<string, Row>;
    chosen: string | undefined;
    onShow: ((id: string) => void) | undefined;
  }
  const { list, skill, marks, chosen, onShow }: Props = $props();
  const hasCooldown = $derived(new Set(list.map(({ cooldown }) => cooldown)).size > 1);
  const isShort = $derived(list.every(({ name, short }) => name !== short));
  /** The numbers of a strength in the order of the columns. */
  const numbersOf = ({ measures, mana, cooldown, skill: needed }: Strength) => [
    ...measures,
    { label: "Mana", value: mana },
    ...(hasCooldown ? [{ label: "Cooldown", value: cooldown ?? "None" }] : []),
    ...(list.some((each) => each.skill) ? [{ label: skill ?? "Skill", value: needed ?? "None" }] : []), // prettier-ignore
  ];
</script>

<!-- One row for each strength, so that a reader compares them from top to bottom. -->
<table>
  <thead>
    <tr>
      <th scope="col">{isShort ? "Tier" : "Name"}</th>
      {#each numbersOf(list[0]!) as { label } (label)}<th
          scope="col"
          class:long={label.length > 16}
        >
          {label}
        </th>{/each}
      <th scope="col" class="from">Where to get it</th>
    </tr>
  </thead>
  <tbody>
    {#each list as strength (strength.id)}
      {@const { id, name, short, href, effects, summons, source, way } = strength}
      {@const mark = marks.get(id)}
      <tr {id} class:chosen={id === chosen}>
        <th scope="row">
          <a {href} aria-label={name}>{short}</a>
          {#each effects as { attack, text } (attack)}
            <p>
              {#if attack}<b>{attack}:</b>{/if}
              {text}
            </p>
          {/each}
          {#if summons}<p>{summons}</p>{/if}
        </th>
        {#each numbersOf(strength) as { label, value } (label)}
          <td class="number"><span class="label">{label}</span> {value}</td>
        {/each}
        <td class="from">
          <div>
            {#if mark && onShow}
              <Show kind={mark.kind} {name} isChosen={id === chosen} onShow={() => onShow(id)} />
            {/if}
            {#if source}
              <div class="source">
                <p class="giver">
                  <b>
                    {#if source.href}<a href={source.href}>
                        {source.name}
                      </a>{:else}{source.name}{/if}
                  </b>
                  {#if source.value}
                    <span>
                      <b>{source.value}</b>{#if source.unit}&nbsp;{source.unit}{/if}
                    </span>
                  {/if}
                </p>
                {#each source.lines as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
                {#if source.isTheft}<p><Tag text="Theft" isCrime /></p>{/if}
              </div>
            {:else if way.length > 0}<p><Pieces pieces={way} /></p>
            {:else}<p>No known source.</p>{/if}
          </div>
        </td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    line-height: 1.3;
    text-align: left;
  }
  th,
  td {
    padding: 0.625rem var(--space-3) 0.625rem 0;
    vertical-align: top;
  }
  :is(th, td):last-child {
    padding-right: 0;
  }
  thead th {
    padding-top: 0;
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
    vertical-align: bottom;
  }
  tbody tr {
    border-top: 1px solid var(--line);
  }
  tbody th,
  .number {
    font-weight: 800;
  }
  .from {
    width: 38%;
  }
  /* "Frost damage over time" needs two lines, not four. */
  .long {
    min-width: 6.5rem;
  }
  p {
    font-size: var(--text-small);
    font-weight: 400;
  }
  tbody th p,
  .source p:not(.giver) {
    color: var(--ink-soft);
  }
  .chosen {
    background: var(--lit);
  }
  .label {
    display: none;
  }
  .from > div {
    display: flex;
    gap: 0.25rem;
  }
  .from :global(button) {
    flex: none;
    margin-block: -0.75rem;
  }
  .source {
    flex: 1;
  }
  .giver {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    font-size: inherit;
  }
  .giver span {
    white-space: nowrap;
  }
  /* A narrow list has no room for columns: the numbers stand in one line below the name. */
  @container (max-width: 34rem) {
    table,
    tbody {
      display: block;
    }
    thead {
      display: none;
    }
    tr {
      display: flex;
      flex-wrap: wrap;
      column-gap: var(--space-3);
      padding: 0.75rem 0;
    }
    tbody :is(th, td) {
      width: auto;
      padding: 0;
    }
    tbody :is(th, .from) {
      flex: 0 0 100%;
    }
    .label {
      display: inline;
      color: var(--ink-soft);
      font-weight: 400;
    }
    tbody .from {
      margin-top: 0.5rem;
    }
  }
</style>
