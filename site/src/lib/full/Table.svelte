<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import type { Column, TableGroup, TableRow } from "./table.ts";

  interface Props {
    /** What the names are. */
    title: string;
    columns: readonly Column[];
    groups: readonly TableGroup[];
    /** The id of the lit row: the one that a reader chose, or their own. */
    chosen?: string | undefined;
    /** For names that change what the page shows instead of leading elsewhere. */
    onPick?: ((id: string) => void) | undefined;
    /** Whether the heading above the table says already what the names are. */
    isTitled?: boolean;
    /** Whether it stays a table in a narrow column, because it holds only short numbers. */
    isShort?: boolean;
    /** What stands below the numbers of a row, over its whole width. */
    below?: Snippet<[row: TableRow]> | undefined;
  }
  /** Things that differ in numbers, one to a row. It fills its column, and its last number ends on the edge. */
  const {
    title,
    columns,
    groups,
    chosen,
    onPick,
    isTitled = false,
    isShort = false,
    below,
  }: Props = $props();
  /** Without the columns of words, which have lines of their own on a phone. */
  const count = $derived(columns.filter(({ isText }) => !isText).length);
</script>

{#snippet name({ id, name: whole, short = whole, href }: TableRow)}
  {#if href}
    <a
      {href}
      aria-label={short === whole ? undefined : whole}
      aria-current={onPick && id === chosen ? "true" : undefined}
      onclick={onPick &&
        ((event) => {
          event.preventDefault();
          onPick(id);
        })}
    >
      {short}
    </a>
  {:else}{short}{/if}
{/snippet}

<div class:short={isShort} style:--numbers={count}>
  <table class:pictured={groups.some(({ rows }) => rows.some(({ look }) => look))}>
    <thead>
      <tr>
        <th scope="col"><span class:unseen={isTitled}>{title}</span></th>
        {#each columns as { label, isText } (label)}
          <th scope="col" class={isText ? "words" : "number"}>{label}</th>
        {/each}
      </tr>
    </thead>
    {#each groups as { id: group, title: heading, note, rows } (group)}
      {#if heading}
        <tbody class="heading" id={group}>
          <tr>
            <th scope="rowgroup" colspan={columns.length + 1}>
              {heading}
              {#if note}<small>{note}</small>{/if}
            </th>
          </tr>
        </tbody>
      {/if}
      {#each rows as row (row.id)}
        <tbody id={row.id} class:chosen={row.id === chosen} class:single={count === 1}>
          <tr>
            <th scope="row">
              <div>
                {#if row.look !== undefined}<span class="look">
                    <Icon look={row.look} size={28} />
                  </span>{/if}
                <span>
                  {@render name(row)}
                  {#if row.note}<small>{row.note}</small>{/if}
                </span>
              </div>
            </th>
            {#each row.cells as cell, at (at)}
              {@const { text, isLack = false } = typeof cell === "string" ? { text: cell } : cell}
              <td class={columns[at]!.isText ? "words" : "number"} class:lack={isLack}>
                <i>{columns[at]!.label}</i>
                <span>{text}</span>
              </td>
            {/each}
          </tr>
          {#if below}
            <tr class="below"><td colspan={columns.length + 1}>{@render below(row)}</td></tr>
          {/if}
        </tbody>
      {/each}
    {/each}
  </table>
</div>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    line-height: 1.3;
    text-align: left;
  }
  th,
  td {
    padding: 0.625rem 0 0.625rem var(--space-3);
    vertical-align: baseline;
  }
  th:first-child,
  .below td {
    padding-left: 0;
  }
  thead th {
    padding-top: 0;
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
    vertical-align: bottom;
  }
  .unseen {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  tbody {
    position: relative;
    border-top: 1px solid var(--line);
  }
  tbody :is(th, .number) {
    font-weight: 800;
  }
  .number {
    /* All numbers of a page stand in columns of one width, unless a name needs more. */
    width: clamp(4rem, 13.5cqi, 5.75rem);
    text-align: right;
    font-variant-numeric: lining-nums tabular-nums;
  }
  td.number > span {
    white-space: nowrap;
  }
  /* Words across the page begin where the side column does, so the numbers before them end with the main column. */
  .words {
    width: calc((100cqi - 11 * var(--space-5)) / 12 * 5 + 4 * var(--space-5));
    padding-left: 0;
    font-size: var(--text-small);
  }
  .number:has(+ .words) {
    width: calc(5.75rem + var(--space-5));
    padding-right: var(--space-5);
  }
  .pictured tbody:not(.heading) > tr:not(.below) > * {
    vertical-align: middle;
  }
  th > div {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  .look {
    flex: none;
    display: grid;
    place-items: center;
    width: 2.75rem;
    margin-block: -0.375rem;
  }
  small {
    margin-left: 0.25rem;
    color: var(--ink-soft);
    font:
      400 var(--text-small) / 1.3 "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
  .heading {
    border-top: 0;
  }
  .heading th {
    padding: var(--space-4) 0 0.375rem;
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  thead + .heading th {
    padding-top: var(--space-2);
  }
  .below td {
    padding-top: 0;
  }
  tr:has(+ .below) > * {
    padding-bottom: 0.125rem;
  }
  .lack {
    color: var(--accent);
  }
  /* The area of the chosen one reaches beyond what it holds, as that of a row does. */
  .chosen > tr > * {
    background: var(--lit);
  }
  .chosen {
    box-shadow:
      -0.75rem 0 var(--lit),
      0.75rem 0 var(--lit);
  }
  i {
    display: none;
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-style: normal;
    font-weight: 400;
  }
  /* A narrow column has no room for columns. Each row is a block: its numbers side by side with their labels above
     them, and its words as text behind theirs. */
  div:not(.short) {
    container: table / inline-size;
  }
  .short .number {
    width: auto;
  }
  @container table (max-width: 30rem) {
    table,
    tbody {
      display: block;
    }
    thead {
      display: none;
    }
    .heading tr,
    .heading th,
    .below,
    .below td {
      display: block;
    }
    tbody:not(.heading) > tr:not(.below) {
      display: grid;
      /* The numbers of a row share one line, however many there are. */
      grid-template-columns: repeat(var(--numbers), auto) minmax(0, 1fr);
      align-items: end;
      gap: 0.25rem clamp(0.5rem, 4cqi, 1.25rem);
      padding: 0.75rem 0;
    }
    tbody:not(.heading) > tr:not(.below) > * {
      width: auto;
      padding: 0;
      text-align: left;
    }
    .look {
      margin-block: 0;
    }
    /* Their length must not widen the columns of the numbers. */
    tbody:not(.heading) > tr:not(.below) > :is(th, .words) {
      grid-column: 1 / -1;
      width: 0;
      min-width: 100%;
    }
    tbody:not(.heading) > tr:has(+ .below) {
      padding-bottom: 0;
    }
    .below td {
      padding: 0.25rem 0 0.75rem;
    }
    .number > i {
      display: block;
      line-height: 1.1;
    }
    /* A single number stands beside the name. */
    tbody.single:not(.heading) > tr:not(.below) {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    tbody.single:not(.heading) > tr:not(.below) > th {
      grid-column: 1;
    }
    .single .number > i {
      display: inline;
    }
    .words > i {
      display: inline;
      margin-right: 0.25rem;
    }
    .chosen {
      background: var(--lit);
    }
  }
</style>
