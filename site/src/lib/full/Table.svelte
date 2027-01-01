<script lang="ts">
  import type { Snippet } from "svelte";
  import { linesOf } from "#lib/lines.ts";
  import { ended, type Piece, textOf } from "./links.ts";
  import Icon from "./Icon.svelte";
  import Pieces from "./Pieces.svelte";
  import { isStat } from "./statlinks.ts";
  import Tag from "./Tag.svelte";
  import type { Column, Orders, Sorting, TableGroup, TableRow } from "./table.ts";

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
    /** Sorts by the names. The head of such a list stays in view. */
    sort?: Sorting | undefined;
    /**
     * For a long list of things: the label of the one number that a phone shows, at the right edge beside the name. Null
     * where the things have none. The label stays in view above the rows, and what each thing does and where to get it
     * stand below its name.
     */
    lead?: string | null | undefined;
    orders?: Orders | undefined;
    /** What the table holds, for screen readers, where no heading says it. */
    label?: string | undefined;
    /** Whether it stays a table in a narrow column, because it holds only short numbers. */
    isShort?: boolean;
    /** Whether the names of the columns stay in view, because the table is longer than the window. A sorted list always keeps them. */
    isKept?: boolean;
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
    sort,
    lead,
    orders,
    label,
    isShort = false,
    isKept = false,
    below,
  }: Props = $props();
  /** Without the columns of words, which have lines of their own on a phone. */
  const count = $derived(columns.filter(({ isText }) => !isText).length);
  /** With more numbers than that, the names need the room of the columns sooner. */
  const MANY = 5;
  /** Short numbers in that many columns touch each other on a phone. Turned, the rows are the columns, so they have to be few. */
  const isTurning = $derived(
    isShort && count >= MANY && groups.reduce((sum, { rows }) => sum + rows.length, 0) <= MANY,
  );
  /** What is longer than "Heavy Armor 100" is a sentence and breaks into lines. */
  const LONGEST = 16;
  /** Several columns of words share the room beside the name, and so does one beside many numbers. */
  const words = $derived(columns.filter(({ isText }) => isText).length);
  const numbers = $derived(columns.length - words);
  /** Whether a line ends with a full stop, or holds nothing yet. */
  const isEnded = (line: TableRow["line"] = "") =>
    /(?:^|[.!?])$/.test(typeof line === "string" ? line : textOf(ended(line)));
  /** Whoever speaks to their computer says what they see, so the whole name has to hold the short one. */
  const calledFor = (short: string, whole: string) =>
    short === whole ? undefined : whole.includes(short) ? whole : `${short}, ${whole}`;
  /** The column of each number in the grid of a tablet, after that of the names. */
  const numberOf = $derived(
    columns.map((_, at) => columns.slice(0, at).filter(({ isText }) => !isText).length + 2),
  );
  const isLed = $derived(lead !== undefined);
</script>

{#snippet name({ id, name: whole, short = whole, href }: TableRow)}
  {#if href}
    <a
      {href}
      aria-label={calledFor(short, whole)}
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

{#snippet said(text: string | readonly Piece[])}
  <Pieces pieces={typeof text === "string" ? [{ text }] : text} isRow />
{/snippet}

{#snippet arrow(by: Sorting)}
  <svg viewBox="0 0 10 12" aria-hidden="true">
    <path d={by.order === "ascending" ? "M5 2 9 9H1z" : "M5 10 1 3h8z"} />
  </svg>
{/snippet}
{#snippet head(text: string, by: Sorting | undefined, href?: string, isNumber = false)}
  {#if by}
    <button type="button" disabled={!by.onSort} onclick={by.onSort}>
      {#if isNumber}{@render arrow(by)}{/if}{text}{#if !isNumber}{@render arrow(by)}{/if}
    </button>
  {:else}{@render named({ label: text, href })}{/if}
{/snippet}
<!-- A column can be about an item or a skill, such as the level that things ask for. -->
{#snippet named({ label: text, href }: Pick<Column, "label" | "href">)}
  {#if href || isStat(text)}<Pieces
      pieces={[{ text, ...(href ? { href } : {}) }]}
      isRow
    />{:else}{text}{/if}
{/snippet}

<div
  class={isShort ? "short" : "wide"}
  class:many={count > MANY}
  class:turning={isTurning}
  class:worded={words > 0 && columns.length > 3}
  class:led={isLed}
  class:tabled={isLed || (words > 0 && columns.length > 3)}
  style:--words={words}
  style:--lines={columns.length + 1}
  style:--numbers={Math.max(1, numbers)}
  style:--tablet={linesOf(Math.max(1, numbers), 5).across}
  style:--phone={linesOf(Math.max(1, count), 3).across}
  style:--room="{74 - 9.3 * numbers}%"
>
  <!-- The roles keep it a table for screen readers when a narrow column shows its rows as blocks. -->
  <!-- svelte-ignore a11y_no_redundant_roles -->
  <table
    role="table"
    aria-label={label}
    class:pictured={groups.some(({ rows }) => rows.some(({ look }) => look))}
    class:list={sort}
    class:kept={isKept}
    class:worded={words > 1}
    class:named={words > 1 || columns.some(({ isNamed }) => isNamed)}
    class:crowded={words > 0 && numbers >= MANY}
  >
    <thead>
      <tr>
        <th scope="col" aria-sort={sort?.order}>
          <span class="title" class:unseen={isTitled}>{@render head(title, sort)}</span>
          {#if orders}
            <select
              class:for-scripts={!orders.isReady}
              aria-label="Sort by"
              bind:value={() => orders.value, (code) => orders.onOrder(code)}
            >
              {#each orders.options as { code, label: order } (code)}
                <option value={code}>{order}</option>
              {/each}
            </select>
          {/if}
        </th>
        {#each columns as { label: text, href, isText, sort: by } (text)}
          <th
            scope="col"
            class={isText ? "words" : "number"}
            class:lead={text === lead}
            aria-sort={by?.order}
          >
            {@render head(text, by, href, !isText)}
          </th>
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
        <tbody
          id={row.id}
          class:chosen={row.id === chosen}
          class:single={!isLed && count < 2}
          class:faint={row.isFaint}
          class:toned={row.tone}
          style:--tone={row.tone}
        >
          <tr>
            <!-- In a list, the row says itself what a card would, and the card would cover the rows around it. -->
            <th scope="row" data-no-card={isLed ? "" : undefined}>
              <div>
                {#if row.look !== undefined}<span class="look">
                    <Icon look={row.look} size={28} />
                  </span>{/if}
                <span class="about">
                  <span class="name">
                    {@render name(row)}{#if row.note}&nbsp;<small>{row.note}</small>{/if}
                  </span>
                  {#if row.tag || row.line || row.later}<span class="line">
                      {#if row.tag}<Tag text={row.tag} isCrime />{/if}
                      {#if row.line}{@render said(
                          ended(typeof row.line === "string" ? [{ text: row.line }] : row.line),
                        )}{/if}{#if row.later}<span class="later">
                          {isEnded(row.line) ? " " : ". "}{row.later}
                        </span>{/if}
                    </span>{/if}
                </span>
              </div>
            </th>
            {#each row.cells as cell, at (at)}
              {@const {
                text,
                note,
                isLack = false,
              } = typeof cell === "string" ? { text: cell } : cell}
              <td
                class={columns[at]!.isText ? "words" : "number"}
                class:lack={isLack}
                style:--at={columns[at]!.isText ? undefined : numberOf[at]}
                class:lead={columns[at]!.label === lead}
                class:named={columns[at]!.isNamed}
                class:empty={text.length === 0}
                class:long={(typeof text === "string" ? text : textOf(text)).length > LONGEST}
              >
                <!-- A short table always shows its head. -->
                {#if !isShort}<i>{@render named(columns[at]!)}</i>{/if}
                <span>
                  {@render said(text)}
                </span>
                {#if note}<small>{note}</small>{/if}
                {#if isLack && row.later}<small class="later">{row.later}</small>{/if}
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
    font: var(--font-small);
    border-collapse: collapse;
    text-align: left;
  }
  th,
  td {
    padding: var(--space-2) 0 var(--space-2) var(--space-3);
    vertical-align: baseline;
  }
  th:first-child,
  .below td {
    padding-left: 0;
  }
  thead th {
    padding-top: 0;
    color: var(--ink-soft);
    font: var(--font-small);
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
    font: var(--font-name);
  }
  .number {
    /* All numbers of a page stand in columns of one width, unless a name needs more. */
    width: clamp(4rem, 13.5cqi, 5.75rem);
    text-align: right;
    font-variant-numeric: lining-nums tabular-nums;
  }
  td.number:not(.long) > span {
    white-space: nowrap;
  }
  /* Words across the page begin where the side column does, so the numbers before them end with the main column. */
  .words {
    width: calc((100cqi - 11 * var(--space-5)) / 12 * 5 + 4 * var(--space-5));
    padding-left: 0;
    font: var(--font-small);
  }
  :is(.worded, .crowded) .words {
    width: calc(var(--room) / var(--words));
    padding-left: var(--space-3);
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
    gap: var(--space-2);
  }
  .look {
    flex: none;
    display: grid;
    place-items: center;
    width: 2.75rem;
    margin-block: -0.375rem;
  }
  small {
    margin-left: var(--space-0);
    color: var(--ink-soft);
    font: var(--font-small);
  }
  td small {
    display: block;
    margin: 0;
  }
  .number small {
    white-space: nowrap;
  }
  .later {
    display: none;
  }
  .line {
    display: block;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .faint {
    color: var(--ink-soft);
  }
  .faint .look {
    filter: grayscale(0.8);
    opacity: 0.7;
  }
  /* The head stays above the rows of a long list. */
  :is(.list, .kept) thead th {
    position: sticky;
    /* Below the heading of its part, where that stays in view too. */
    top: calc(var(--header) + var(--held, 0rem));
    z-index: 1;
    /* The torn edge of the menu bar reaches that far over it. */
    padding-block: var(--space-2) 0;
    background: var(--ground);
    vertical-align: middle;
  }
  /* The whole head sorts where there is room for it. */
  thead select {
    display: none;
  }
  thead button {
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    /* A name in two lines ends where its numbers do. */
    text-align: inherit;
    cursor: pointer;
  }
  /* The arrow of the next column has its room here. */
  .list .number {
    padding-left: var(--space-4);
  }
  thead button:disabled {
    cursor: default;
  }
  thead button:hover:not(:disabled) {
    color: var(--beam);
  }
  [aria-sort] {
    color: var(--ink);
    font: var(--font-label);
  }
  svg {
    width: 0.625rem;
    height: 0.75rem;
    margin-left: var(--space-0);
    fill: currentColor;
    opacity: 0;
  }
  /* It hangs before the first word of a number and takes no room, so that the head ends where the numbers do. */
  .number svg {
    margin: 0 var(--space-0) 0 calc(-0.625rem - var(--space-0));
  }
  button:hover:not(:disabled) svg {
    opacity: 0.6;
  }
  [aria-sort] svg {
    opacity: 1;
  }
  .heading {
    border-top: 0;
  }
  .heading th {
    padding: var(--space-4) 0 var(--space-1);
    font: var(--font-group);
  }
  thead + .heading th {
    padding-top: var(--space-2);
  }
  .below td {
    padding-top: 0;
    color: var(--ink-soft);
  }
  tr:has(+ .below) > * {
    padding-bottom: 0.125rem;
  }
  .lack {
    color: var(--accent);
  }
  /* The row still begins on the edge of the page, with its color. */
  .toned th::before,
  .toned::before {
    position: absolute;
    inset: 0.375rem auto 0.375rem 0;
    width: 0.375rem;
    background: var(--tone);
  }
  .toned th::before {
    content: "";
  }
  .toned th {
    position: relative;
    padding-left: var(--space-3);
  }
  /* The chosen one has the color of the open page in the menu. */
  .chosen th,
  .chosen th > div a {
    color: var(--beam);
  }
  i {
    display: none;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  /* A narrow column has no room for columns. Each row is a block: its numbers side by side with their labels above
     them, and its words as text behind theirs. */
  .wide {
    /* The query below counts in the size of this text, so that a table with many numbers changes sooner. */
    container: table / inline-size;
    font-size: var(--counted, 1rem);
  }
  .wide.many {
    --counted: 1.25rem;
  }
  /* A name beside words and several numbers needs a whole line of its own on a tablet. */
  .wide.tabled {
    --counted: 1.625rem;
  }
  .turning {
    container: turning / inline-size;
  }
  .short .number {
    width: auto;
    padding-left: var(--space-2);
  }
  @container (max-width: 24rem) {
    .short .number {
      padding-left: var(--space-0);
    }
  }
  @container (max-width: 20rem) {
    .short .number {
      padding-left: 0.1875rem;
      font: var(--font-label);
    }
    /* Six columns only fit with the lighter letters and some of the space beside the page. */
    .short thead .number,
    .short thead .number :global(a) {
      font: var(--font-small);
    }
    .short:not(.turning):has(thead th:nth-child(6)) {
      margin-inline: calc(-1 * var(--space-2));
      /* Where letters are a little wider, a finger moves the table and not the page. */
      overflow-x: auto;
    }
    .short:not(.turning):has(thead th:nth-child(6)) .number {
      font: var(--font-small);
    }
  }
  /* On a phone the names of the columns stand at the left, and each row becomes a column of numbers. */
  @container turning (max-width: 24rem) {
    table {
      display: grid;
      grid-template: repeat(var(--lines), auto) / minmax(min-content, 1fr);
      grid-auto-columns: auto;
      grid-auto-flow: column;
    }
    :is(thead, tbody),
    tr {
      display: grid;
      grid-row: 1 / -1;
      grid-template-rows: subgrid;
      border: 0;
    }
    .short.turning tr > :is(th, td) {
      --between: var(--space-2);

      width: auto;
      padding: var(--space-1) 0 var(--space-1) var(--between);
      align-content: center;
    }
    .short.turning thead tr > th {
      padding-left: 0;
      text-align: left;
    }
    .turning tbody tr > th {
      text-align: right;
    }
    .turning tr > :not(:first-child) {
      border-top: 1px solid var(--line);
    }
    /* Such as "start" below its number. */
    .turning th > div {
      display: block;
    }
    .turning th small {
      display: block;
      margin: 0;
    }
  }
  @container turning (max-width: 20rem) {
    .short.turning tr > :is(th, td) {
      --between: var(--space-1);
    }
  }
  @container table (max-width: 30em) {
    table,
    tbody {
      display: block;
    }
    table {
      --across: var(--tablet);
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
    /* The numbers of all rows stand in the same columns, which share the whole width. */
    tbody:not(.heading) > tr:not(.below) {
      display: grid;
      grid-template-columns: repeat(var(--across), minmax(0, 1fr));
      align-items: start;
      gap: 0 var(--space-2);
      padding: var(--space-2) 0;
    }
    tbody:not(.heading) > tr:not(.below) > * {
      width: auto;
      padding: 0;
      text-align: left;
    }
    /* As a block, the whole row can draw what its cells draw in a table. */
    .toned::before {
      content: "";
    }
    .toned th::before {
      content: none;
    }
    tbody.toned:not(.heading) > tr:not(.below) {
      padding-left: var(--space-3);
    }
    .words.empty {
      display: none;
    }
    /* Its label would promise a number. The others keep their columns. */
    .number.empty {
      visibility: hidden;
    }
    .look {
      margin-block: 0;
    }
    tbody:not(.heading) > tr:not(.below) > :is(th, .words) {
      grid-column: 1 / -1;
    }
    /* Labels, numbers and notes have a row each, so that the numbers stay level when a label takes two lines. */
    tbody:not(.heading) > tr:not(.below) > .number {
      display: grid;
      /* A long note must not widen the label. */
      grid-template-columns: minmax(0, 1fr);
      grid-row: span 3;
      grid-template-rows: subgrid;
      justify-items: start;
      max-width: 100%;
      padding-top: var(--space-0);
    }
    .number small {
      white-space: normal;
    }
    .words {
      margin-top: var(--space-0);
    }
    tbody:not(.heading) > tr:has(+ .below) {
      padding-bottom: 0;
    }
    .below td {
      padding: var(--space-0) 0 var(--space-2);
    }
    /* A skill with its level can be longer than a column. */
    td.number:not(.long) > span {
      white-space: normal;
    }
    .number > i {
      display: block;
      align-self: end;
      font: var(--font-small);
    }
    .words > i {
      display: inline;
      margin-right: var(--space-0);
    }
    /* A single column of words says itself what it is, and every row would repeat it. */
    table:not(.named) .words > i {
      display: none;
    }
  }
  /* A tablet has room for the numbers beside the names, but not for the words. They stand below, across the row. */
  @container table (min-width: 30.01rem) and (max-width: 48.75rem) {
    .tabled > table {
      display: grid;
      grid-template-columns: minmax(0, 1fr) repeat(var(--numbers), fit-content(4.25rem));
      column-gap: var(--space-3);
    }
    .tabled > table :is(thead, tbody),
    .tabled > table :is(thead, tbody) > tr:not(.below) {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
    }
    .tabled > table thead tr > :is(th, .number) {
      width: auto;
      padding: 0 0 var(--space-1);
      align-self: end;
    }
    /* All of them stay in view with the first. */
    .tabled > :is(.list, .kept) thead {
      position: sticky;
      top: calc(var(--header) + var(--held, 0rem));
      z-index: 1;
      padding-top: var(--space-2);
      background: var(--ground);
    }
    .tabled > :is(.list, .kept) thead th {
      position: static;
    }
    .tabled > table thead .words {
      display: none;
    }
    .tabled > table tbody:not(.heading) > tr:not(.below) {
      gap: 0 var(--space-3);
      align-items: center;
    }
    .tabled > table tbody:not(.heading) > tr:not(.below) > th {
      grid-column: 1;
    }
    .tabled > table tbody:not(.heading) > tr:not(.below) > .number {
      width: auto;
      display: block;
      grid-row: auto;
      padding: 0;
      text-align: right;
    }
    .tabled > table .number > i {
      display: none;
    }
    /* Also those that stand before the numbers on a wider page. */
    .tabled > table .words {
      order: 1;
    }
  }
  /* In a long list, the words follow each other in lines below the name, and say themselves what they are. */
  @container table (max-width: 48.75rem) {
    .led :is(th > div, .about) {
      display: contents;
    }
    .led .words:not(.named) > i {
      display: none;
    }
    .led .words > small {
      display: inline;
      margin: 0;
    }
    .led .words > span:has(+ small)::after {
      content: ".";
    }
  }
  /* They begin where the name does and have the whole width, also below the numbers. */
  @container table (min-width: 30.01rem) and (max-width: 48.75rem) {
    .led > table {
      --beside: calc(2.75rem + var(--space-2));
    }
    .led > table > tbody:not(.heading) > tr:not(.below) {
      position: relative;
      align-content: start;
      align-items: start;
      min-height: calc(2.75rem + 2 * var(--space-2));
    }
    .led > table > tbody:not(.heading) > tr:not(.below) > th {
      display: grid;
      /* What the thing does has a row of its own, below what stands under a number. */
      grid-area: 1 / 1 / span 2 / -1;
      grid-template: subgrid / subgrid;
    }
    .led > table > tbody:not(.heading) > tr:not(.below) > .number {
      grid-area: 1 / var(--at);
    }
    /* Below the numbers there is room for what one of them becomes. */
    .led .line > .later {
      display: inline;
    }
    .led td.number:not(.lack) > small {
      display: none;
    }
    .led .look {
      position: absolute;
      top: var(--space-2);
      margin: 0;
    }
    .led :is(.name, .line),
    .led > table > tbody:not(.heading) > tr:not(.below) > .words {
      padding-left: var(--beside);
    }
    .led .line {
      grid-column: 1 / -1;
    }
    .led td.words {
      margin: 0;
    }
  }
  /* A phone has no room for the further numbers, but a tablet has. */
  @container table (max-width: 30rem) {
    table {
      --across: var(--phone);
    }
    /* A single number stands beside the name. */
    tbody.single:not(.heading) > tr:not(.below) {
      grid-template-columns: minmax(0, 1fr) fit-content(50%);
    }
    tbody.single:not(.heading) > tr:not(.below) > th {
      grid-column: auto;
    }
    .single .words {
      order: 1;
    }
    .single .number > i {
      display: inline;
    }
    /* It ends at the edge, also beside a longer note. */
    tbody.single:not(.heading) > tr:not(.below) > .number:not(.extra) {
      display: block;
      grid-row: auto;
      padding-top: 0;
      text-align: right;
    }
    /*
     * A long list. The picture stands beside everything else, the number at the edge, and what the thing does, what it
     * asks for and where it is have the rest of the width below the name.
     */
    .led > table > tbody > tr:not(.below) {
      position: relative;
      grid-template-columns: 2.75rem minmax(0, 1fr) auto;
      gap: 0 var(--space-2);
      align-content: start;
      /* The picture has room beside a name alone. */
      min-height: calc(2.75rem + 2 * var(--space-2));
    }
    .led > table > tbody > tr:not(.below) > th {
      display: grid;
      grid-row: 1;
      grid-template-columns: subgrid;
    }
    .led :is(th > div, .about) {
      display: contents;
    }
    .led .look {
      position: absolute;
      top: var(--space-2);
      margin: 0;
    }
    .led .name {
      grid-column: 2;
    }
    .led .line {
      grid-column: 2 / -1;
    }
    .led > table > tbody > tr:not(.below) > .number:not(.lead, .lack) {
      display: none;
    }
    .led > table > tbody > tr:not(.below) > td.lead {
      display: block;
      grid-area: 1 / 3;
      padding: 0;
      text-align: right;
    }
    .led td.lead > i,
    .led td.lead:not(.lack) > small {
      display: none;
    }
    .led > table > tbody > tr:not(.below) > :is(.words, .lack:not(.lead)) {
      display: block;
      grid-column: 2 / -1;
      grid-row: auto;
      margin: 0;
      padding: 0;
      text-align: left;
      font: var(--font-small);
    }
    .led > table > tbody > tr:not(.below) > .empty {
      display: none;
    }
    .led td.lack:not(.lead) > .later::before {
      content: ". ";
      margin-left: -0.25em;
    }
    .led td.lack:not(.lead) > :is(i, small) {
      display: inline;
      margin: 0;
    }
    .led td.lack.lead > .later {
      display: none;
    }
    .led td.lack:not(.lead) > span:has(+ small)::after {
      content: ",";
    }
    /* Its head is one line: the order of the list, and what the numbers below are. */
    .led > table > thead {
      position: sticky;
      top: calc(var(--header) + var(--held, 0rem));
      z-index: 1;
      display: block;
      /* The rough edge of a held heading hangs over it. */
      padding-block: var(--space-2) var(--space-1);
      background: var(--ground);
    }
    /* The rough edge of the header hangs over the field. */
    .led > table > thead:has(select) {
      padding-top: var(--space-3);
    }
    .led > table > thead > tr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
    }
    .led > table > thead th {
      position: static;
      display: none;
      width: auto;
      padding: 0;
    }
    .led > table > thead :is(th:first-child, .lead) {
      display: block;
    }
    .led > table > thead .lead {
      flex: none;
      width: auto;
      padding: 0;
      color: var(--ink);
      font: var(--font-label);
    }
    .led thead:has(select) svg {
      display: none;
    }
    .led thead:has(select) .title {
      display: none;
    }
    .led thead select {
      display: block;
      width: 100%;
    }
  }
  /* The longest order needs the room beside "Physical armor". */
  @container table (max-width: 20rem) {
    .led > table > thead .lead {
      width: min-content;
    }
    .led thead select {
      padding-inline: var(--space-1);
    }
  }
</style>
