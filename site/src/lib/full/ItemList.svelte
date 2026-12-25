<script lang="ts">
  import { onMount } from "svelte";
  import Filters from "./Filters.svelte";
  import Icon from "./Icon.svelte";
  import { filtered, queryOf, sorted, type Listing } from "./listing.ts";

  const { listing, label }: { listing: Listing; label: string } = $props();
  const { columns, filters, rows } = $derived(listing);

  let typed = $state("");
  let picked = $state<Record<string, string>>({});
  // Each list gets a component of its own.
  // svelte-ignore state_referenced_locally
  let sort = $state({ ...listing.sort });
  /** Whether a phone shows the filters, which take half of its screen. */
  let unfolded = $state(false);
  const active = $derived(Object.values(picked).filter(Boolean).length);
  /** Whether the list shows what nobody has confirmed yet. */
  let unsure = $state(false);
  /** Without scripts the list stands in its first order and shows no controls. */
  let ready = $state(false);

  const found = $derived(sorted(filtered(rows, picked, typed), columns, sort));
  const shown = $derived(ready && !unsure ? found.filter(({ source }) => source) : found);
  const unconfirmed = $derived(found.filter(({ source }) => !source).length);
  const changed = $derived(typed !== "" || Object.values(picked).some(Boolean));
  const heads = $derived([{ id: "name", label: "Name", numeric: false }, ...columns]);
  const code = $derived((sort.down ? "-" : "") + sort.by);

  onMount(() => {
    const address = new URLSearchParams(location.search);
    typed = address.get("q") ?? "";
    for (const { id, options } of filters) {
      const value = address.get(id) ?? "";
      if (options.includes(value)) picked[id] = value;
    }
    const order = address.get("sort") ?? "";
    const by = order.replace(/^-/, "");
    if (heads.some(({ id }) => id === by)) sort = { by, down: order.startsWith("-") };
    ready = true;
  });

  /** Keeps the address up to date, so that a reader can share it or come back to it. */
  $effect(() => {
    if (!ready) return;
    const query = queryOf(typed, picked, sort, listing.sort);
    if (query !== location.search)
      history.replaceState(history.state, "", location.pathname + query + location.hash);
  });

  function sortBy(id: string) {
    const numeric = heads.find((head) => head.id === id)?.numeric ?? false;
    sort = { by: id, down: sort.by === id ? !sort.down : numeric };
  }
  function clear() {
    typed = "";
    picked = {};
  }
</script>

{#if ready && rows.length > 12}
  <Filters label="Filter {label}" {unfolded}>
    <label class="typed">
      <span>Name or effect</span>
      <input type="search" bind:value={typed} autocomplete="off" spellcheck="false" />
    </label>
    <button
      type="button"
      class="link unfold"
      aria-expanded={unfolded}
      onclick={() => (unfolded = !unfolded)}
    >
      Filter and sort{active > 0 ? ` (${active})` : ""}
    </button>
    {#each filters as { id, label: name, options } (id)}
      <label>
        <span>{name}</span>
        <select bind:value={() => picked[id] ?? "", (value) => (picked[id] = value)}>
          <option value="">Any</option>
          {#each options as option (option)}<option>{option}</option>{/each}
        </select>
      </label>
    {/each}
    <label class="order">
      <span>Sort by</span>
      <select
        bind:value={
          () => code, (value) => (sort = { by: value.replace(/^-/, ""), down: value[0] === "-" })
        }
      >
        {#each heads as { id, label: name, numeric } (id)}
          {#if numeric}
            <option value="-{id}">{name}, highest first</option>
            <option value={id}>{name}, lowest first</option>
          {:else}
            <option value={id}>{name}, A to Z</option>
            <option value="-{id}">{name}, Z to A</option>
          {/if}
        {/each}
      </select>
    </label>
  </Filters>
{/if}

<p class="count" role="status">
  {#if found.length === 0}No matches
  {:else}{found.length - unconfirmed}
    {found.length - unconfirmed === 1 ? "item" : "items"}
  {/if}
  {#if unconfirmed > 0 && ready}
    <button type="button" class="link" onclick={() => (unsure = !unsure)}>
      {unsure ? "Hide" : "Show"}
      {unconfirmed} unconfirmed
    </button>
  {/if}
  {#if changed}<button type="button" class="link" onclick={clear}>Clear filters</button>{/if}
</p>

{#if shown.length > 0}
  <!-- The roles keep the table a table for screen readers when a phone shows its rows as blocks. -->
  <!-- svelte-ignore a11y_no_redundant_roles -->
  <table role="table" aria-label={label}>
    <thead role="rowgroup">
      <tr role="row">
        {#each heads as { id, label: name, numeric } (id)}
          <th
            role="columnheader"
            scope="col"
            class:numeric
            aria-sort={sort.by === id ? (sort.down ? "descending" : "ascending") : undefined}
          >
            {#if ready}
              <button type="button" onclick={() => sortBy(id)}>
                {name}<svg viewBox="0 0 10 12" aria-hidden="true">
                  <path d={sort.by === id && !sort.down ? "M5 2 9 9H1z" : "M5 10 1 3h8z"} />
                </svg>
              </button>
            {:else}{name}{/if}
          </th>
        {/each}
        <th role="columnheader" scope="col">Source</th>
      </tr>
    </thead>
    <tbody role="rowgroup">
      {#each shown as row (row.href)}
        <tr role="row" class:lost={!row.source}>
          <th role="rowheader" scope="row">
            <div class="item">
              {#if row.picture}
                <div class="thing sun">
                  <img
                    class:long={row.picture.isLong}
                    src={row.picture.src}
                    alt=""
                    width="56"
                    height="56"
                    loading="lazy"
                  />
                </div>
              {:else}<div class="thing"><Icon src={row.icon ?? undefined} size={36} /></div>{/if}
              <a href={row.href}>{row.name}</a>
              {#if row.note}<small>{row.note}</small>{/if}
            </div>
          </th>
          {#each columns as { id, label: name, numeric }, at (id)}
            <td role="cell" class:numeric class:empty={!row.cells[at]?.text}>
              <span class="label" aria-hidden="true">{name}</span>
              <span class:long={!numeric}>{row.cells[at]?.text}</span>
            </td>
          {/each}
          <td role="cell" class="source">
            {row.source ?? `Unconfirmed. ${row.unconfirmed ?? ""}`}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
{/if}

<style>
  .unfold {
    display: none;
  }
  .count {
    margin: var(--space-3) 0 var(--space-2);
    color: var(--ink-soft);
  }
  thead button {
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: inherit;
    cursor: pointer;
  }
  thead button:hover {
    color: var(--beam);
  }
  .count .link {
    margin-left: 0.75rem;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-small);
    line-height: 1.3;
  }
  thead th {
    position: sticky;
    top: var(--header);
    z-index: 1;
    padding: 0 1rem 0 0;
    background: var(--ground);
    color: var(--ink-soft);
    font-weight: 400;
    text-align: left;
    white-space: nowrap;
  }
  thead button {
    min-height: 2.75rem;
  }
  [aria-sort] {
    color: var(--ink);
    font-weight: 800;
  }
  svg {
    width: 0.625rem;
    height: 0.75rem;
    margin-left: 0.35rem;
    fill: currentColor;
    opacity: 0;
  }
  button:hover svg,
  button:focus-visible svg {
    opacity: 0.6;
  }
  th[aria-sort] button svg {
    opacity: 1;
  }
  tbody tr {
    border-top: 1px solid var(--line);
  }
  tbody tr:hover {
    background: var(--panel);
  }
  tbody th,
  td {
    padding: 0.45rem 1rem 0.5rem 0;
    text-align: left;
    vertical-align: middle;
  }
  tbody th {
    min-width: 15rem;
    font-weight: 400;
  }
  .numeric {
    text-align: right;
  }
  .numeric + :not(.numeric) {
    padding-left: 1rem;
  }
  .long {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    line-clamp: 2;
    -webkit-line-clamp: 2;
  }
  td.numeric {
    white-space: nowrap;
  }
  /* An item without a drawing keeps its room, so that the names stand in one line. */
  .item {
    display: grid;
    grid-template-columns: 3.5rem minmax(0, 1fr);
    align-content: center;
    column-gap: 0.8rem;
    min-height: 3.5rem;
  }
  /* The thing before a small sun, as on its page. */
  .thing {
    --sun: var(--sun-thing);
    position: relative;
    grid-row: 1 / 3;
    align-self: center;
    display: grid;
    place-items: center;
    width: 3.5rem;
    height: 3.5rem;
  }
  .thing::before {
    width: 3rem;
  }
  .thing img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    /* A rim of light, without which a thin or dark thing is lost on its sun. */
    --rim: drop-shadow(0 0 0.6px rgb(255 236 214 / 90%))
      drop-shadow(0 0 0.6px rgb(255 236 214 / 60%));
    filter: var(--rim);
  }
  /* A sword lies across its sun, where there is more room for it. */
  .thing .long {
    rotate: 40deg;
    scale: 1.25;
    filter: brightness(1.3) var(--rim);
  }
  a {
    grid-column: 2;
    justify-self: start;
    align-self: center;
    font-size: var(--text);
    font-weight: 800;
  }
  a:only-of-type:last-child {
    grid-row: 1 / 3;
  }
  small {
    grid-column: 2;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .source {
    padding-right: 0;
  }
  .label {
    display: none;
  }
  .lost td {
    color: var(--ink-soft);
  }
  .lost .thing::before {
    filter: grayscale(0.7);
  }
  .lost :global(.thing img) {
    filter: grayscale(1) var(--rim,);
    opacity: 0.7;
  }
  @media (min-width: 62.001rem) {
    .order {
      display: none;
    }
  }
  @media (max-width: 62rem) {
    .unfold {
      display: block;
    }
    table,
    tbody {
      display: block;
    }
    /* The rows name their values, and the select above sorts them. */
    thead {
      display: none;
    }
    tbody tr {
      display: flex;
      flex-wrap: wrap;
      gap: 0.1rem 1.1rem;
      padding: 0.6rem 0 0.7rem;
    }
    tbody th {
      flex: 1 0 100%;
      padding: 0;
    }
    td {
      padding: 0;
      text-align: left;
    }
    .empty {
      display: none;
    }
    .label {
      display: inline;
      color: var(--ink-soft);
    }
    .source {
      flex: 1 0 100%;
      color: var(--ink-soft);
    }
    td,
    .numeric + :not(.numeric) {
      padding-left: 0;
    }
    .long {
      display: inline;
    }
  }
</style>
