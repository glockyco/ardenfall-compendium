<script lang="ts">
  import { onMount } from "svelte";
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
  <form
    class:unfolded
    role="search"
    aria-label="Filter {label}"
    onsubmit={(event) => event.preventDefault()}
  >
    <label class="typed">
      <span>Name or effect</span>
      <input type="search" bind:value={typed} autocomplete="off" spellcheck="false" />
    </label>
    <button
      type="button"
      class="unfold"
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
  </form>
{/if}

<p class="count" role="status">
  {found.length - unconfirmed}
  {found.length - unconfirmed === 1 ? "item" : "items"}
  {#if unconfirmed > 0 && ready}
    <button type="button" class="clear" onclick={() => (unsure = !unsure)}>
      {unsure ? "Hide" : "Show"}
      {unconfirmed} unconfirmed
    </button>
  {/if}
  {#if changed}<button type="button" class="clear" onclick={clear}>Clear filters</button>{/if}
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
            <a href={row.href}>
              <span class="icon"><Icon src={row.icon ?? undefined} size={36} /></span><span>
                {row.name}
              </span>
            </a>
            <small>{row.note}</small>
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
{:else}
  <p class="nothing">No matching items.</p>
{/if}

<style>
  form {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-3);
  }
  label {
    display: grid;
    flex: 0 1 12rem;
    gap: 0.2rem;
  }
  .typed {
    flex: 1 1 14rem;
    max-width: 24rem;
  }
  label span {
    color: var(--ink-soft);
    font-size: 1rem;
  }
  input,
  select {
    width: 100%;
    min-height: 2.75rem;
    padding: 0.3rem 0.7rem;
    border: 1px solid var(--line-control);
    border-radius: 2px;
    background: var(--ground-deep);
    color: var(--ink);
    font: inherit;
  }
  .unfold {
    display: none;
  }
  .count {
    margin: var(--space-3) 0 var(--space-2);
    color: var(--ink-soft);
  }
  .nothing {
    font-size: var(--text-lead);
  }
  button {
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: inherit;
    cursor: pointer;
  }
  button:hover {
    color: var(--beam);
  }
  .clear {
    min-height: 2.75rem;
    margin-left: 0.75rem;
    color: var(--link);
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 1.0625rem;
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
  [aria-sort] svg {
    opacity: 1 !important;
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
  a {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    color: var(--ink);
    font-weight: 800;
    text-decoration: none;
  }
  a span {
    text-decoration: underline;
    text-decoration-color: var(--line-control);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
  }
  a:hover {
    color: var(--beam);
  }
  th small {
    display: block;
    margin-left: calc(36px + 0.7rem);
    color: var(--ink-soft);
    font-size: 1rem;
  }
  .source {
    padding-right: 0;
  }
  .label {
    display: none;
  }
  /* An item without a picture keeps its room, so that the names stand in one line. */
  .icon {
    flex: none;
    width: 36px;
    height: 36px;
  }
  .lost :is(td, a) {
    color: var(--ink-soft);
  }
  .lost :global(img) {
    filter: grayscale(1);
    opacity: 0.7;
  }
  @media (min-width: 62.001rem) {
    .order {
      display: none;
    }
  }
  @media (max-width: 62rem) {
    label {
      flex: 1 1 10rem;
    }
    .typed {
      flex-basis: 100%;
      max-width: none;
    }
    form:not(.unfolded) label:not(.typed) {
      display: none;
    }
    .unfold {
      display: block;
      min-height: 2.75rem;
      color: var(--link);
      text-decoration: underline;
      text-underline-offset: 0.2em;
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
