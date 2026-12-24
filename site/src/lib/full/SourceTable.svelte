<script lang="ts">
  import { conditionsOf, giver, groupOf, groups, placeKey, worth, type Source } from "./sources.ts";

  interface Props {
    sources: readonly Source[];
    label: string;
    /** The number of each place on the map. */
    numbers?: ReadonlyMap<string, number>;
    /** How many sources each group has in all. */
    totals?: Record<string, number> | undefined;
    /** Shows a place on the map. Without it the numbers are plain text. */
    onShow?: ((number: number) => void) | undefined;
  }
  const { sources, label, numbers, totals, onShow }: Props = $props();
  const parts = $derived(
    groups
      .map((group) => ({ ...group, rows: sources.filter((row) => groupOf(row) === group.id) }))
      .filter(({ rows }) => rows.length > 0),
  );
</script>

<!-- The roles keep the table a table for screen readers when a phone shows its rows as blocks. -->
<!-- svelte-ignore a11y_no_redundant_roles -->
<table role="table" aria-label={label}>
  {#each parts as { id, title, value, rows } (id)}
    <tbody role="rowgroup">
      <tr class="titles" role="row">
        <th role="columnheader" scope="col">
          <b>{title}</b>
          {#if totals && (totals[id] ?? 0) > rows.length}
            <small>{rows.length} of {totals[id]}</small>
          {/if}
        </th>
        <th role="columnheader" scope="col"><span>From</span></th>
        <th role="columnheader" scope="col"><span>{value}</span></th>
        <th role="columnheader" scope="col"><span>Notes</span></th>
      </tr>
      {#each rows as source, index (index)}
        {@const { place } = source}
        {@const number = numbers?.get(placeKey(source) ?? "")}
        {@const { value: main, note } = worth(source)}
        <tr role="row">
          <td role="cell" class="place">
            {#if number && onShow}
              <button
                type="button"
                onclick={() => onShow(number)}
                aria-label="{number}, show on map"
              >
                {number}
              </button>
            {/if}
            <span>
              {#if place}
                {place.name}
                {#if place.entrances.length > 0}
                  <small>Way in: {place.entrances.map((way) => way.place).join(" or ")}</small>
                {:else if place.region}
                  <small>{place.region}</small>
                {/if}
              {:else if source.recipe}
                Crafting
                <small>{source.recipe.craft}</small>
              {:else}Anywhere{/if}
            </span>
          </td>
          <td role="cell" class="from">{giver(source)}</td>
          <td role="cell" class="worth {id}">
            {main}{#if note}<small>{note}</small>{/if}
          </td>
          <td role="cell" class="notes">
            {#each conditionsOf(source) as condition (condition.text)}
              {#if condition.kind === "unconfirmed"}
                <em>{condition.text}</em>
              {:else}<span class={condition.kind} title={condition.text}>
                  {#if condition.kind === "locked"}
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M3 7h10v7H3zM5 7V5a3 3 0 0 1 6 0v2" />
                    </svg>
                  {/if}
                  {condition.short}
                </span>{/if}
              {#each condition.items as { name, address } (name)}
                {#if address}<a href="/items/{address}">{name}</a>{/if}
              {/each}
            {/each}
          </td>
        </tr>
      {/each}
    </tbody>
  {/each}
</table>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 1.0625rem;
    line-height: 1.3;
  }
  th,
  td {
    padding: 0.55rem 0.75rem 0.55rem 0;
    text-align: left;
    vertical-align: top;
  }
  tr {
    border-bottom: 1px solid var(--line);
  }
  .titles th {
    padding-top: var(--space-4);
    vertical-align: bottom;
    color: var(--ink-soft);
    font-size: 1rem;
    font-weight: 400;
  }
  tbody:first-child .titles th {
    padding-top: 0;
  }
  b {
    margin-right: 0.4rem;
    color: var(--ink);
    font: 700 1.5rem/1 var(--display);
  }
  small {
    display: block;
    color: var(--ink-soft);
    font-size: 1rem;
  }
  th small {
    display: inline;
  }
  .place {
    width: 33%;
    font-weight: 800;
  }
  .place small {
    font-weight: 400;
  }
  .place:has(button) {
    position: relative;
    padding-left: 2.5rem;
  }
  .from {
    width: 20%;
  }
  .worth {
    width: 25%;
    color: var(--ink);
    font-size: 1.1875rem;
    font-weight: 800;
  }
  .worth small {
    white-space: pre-line;
    font-weight: 400;
  }
  /* The same circle as on the map. */
  button {
    position: absolute;
    top: 0.5rem;
    left: 0;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--ink);
    color: var(--ink-dark);
    font: inherit;
    font-size: 1rem;
    font-weight: 800;
    line-height: 1;
    cursor: pointer;
  }
  button:hover {
    background: var(--beam);
  }
  .notes span {
    display: inline-block;
    margin: 0 0.6rem 0.2rem 0;
    color: var(--ink-soft);
  }
  /* Why a source is unconfirmed. */
  em {
    display: block;
    color: var(--ink-soft);
    font-style: normal;
  }
  em::before {
    content: "?";
    display: inline-grid;
    place-items: center;
    width: 1.25rem;
    height: 1.25rem;
    margin-right: 0.4rem;
    border: 1px dashed currentColor;
    border-radius: 50%;
    font-size: 0.875rem;
    font-weight: 800;
    line-height: 1;
  }
  .notes .theft,
  .notes .locked {
    padding: 0.05rem 0.5rem 0.15rem;
    background: var(--panel-raised);
    color: var(--ink);
    font-weight: 800;
  }
  .notes .theft {
    background: var(--crimson);
  }
  svg {
    width: 0.9rem;
    height: 0.9rem;
    margin-right: 0.15rem;
    vertical-align: -0.1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
  }
  @container (max-width: 40rem) {
    table,
    tbody,
    .titles,
    .titles th:first-child {
      display: block;
    }
    /* The rows say these themselves. */
    .titles th:not(:first-child) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    tr:not(.titles) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(5.5rem, auto);
      gap: 0.1rem 0.75rem;
      padding: 0.6rem 0 0.65rem;
    }
    td {
      width: auto !important;
      padding-block: 0;
      padding-right: 0;
    }
    button {
      top: 0;
    }
    /* The heading of the column is out of sight here. */
    .certain::before {
      content: "Get ";
      font-weight: 400;
    }
    .worth {
      max-width: 11rem;
      grid-area: 1 / 2 / span 2;
      text-align: right;
    }
    .from {
      grid-area: 2 / 1;
      color: var(--ink-soft);
    }
    .place:has(button) ~ .from,
    .place:has(button) ~ .notes {
      padding-left: 2.5rem;
    }
    .notes {
      grid-column: 1 / -1;
    }
    .notes:not(:has(span, em)) {
      display: none;
    }
  }
</style>
