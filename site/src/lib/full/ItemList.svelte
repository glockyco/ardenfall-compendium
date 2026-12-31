<script lang="ts">
  import { onMount } from "svelte";
  import Filters from "./Filters.svelte";
  import { lackOf, shareFor, statsOf } from "./character/learned.svelte.ts";
  import { askedFor, paidFor, tradeStats } from "./character/selling.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import { type Counted, countedFor, filtered, type Listing, queryOf, scalesIn, sorted } from "./listing.ts"; // prettier-ignore
  import { linked } from "./links.ts";
  import Table from "./Table.svelte";
  import type { Sorting, TableRow } from "./table.ts";
  import { UNCONFIRMED_HINT } from "./words.ts";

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

  /** With the numbers of the reader's character, by which the list also sorts. */
  const counted = $derived(
    rows.map((row) =>
      countedFor(row, shareFor, (scale) => lackOf(scale) !== null, paidFor, askedFor),
    ),
  );
  const found = $derived(sorted(filtered(counted, picked, typed), columns, sort));
  const sure = $derived(found.filter(({ source }) => source));
  const unconfirmed = $derived(found.length - sure.length);
  /** Without them the list would say that something doesn't exist which only nobody has confirmed. */
  const isOnlyUnsure = $derived(sure.length === 0);
  const shown = $derived(unsure || isOnlyUnsure || !ready ? found : sure);
  const changed = $derived(typed !== "" || Object.values(picked).some(Boolean));
  const heads = $derived([
    { id: "name", label: "Name" },
    ...columns,
    { id: "source", label: "Where to get it" },
  ]);
  /** A reader who sorts by a number wants to see it. */
  const main = $derived(/^(?:name|source)$/.test(sort.by) ? listing.main : sort.by);
  /** What the numbers in view follow. A list of one kind of weapon needs only one skill. */
  const stats = $derived.by(() => {
    const items = new Set((unsure || isOnlyUnsure ? found : sure).map(({ item }) => item));
    const isSold = columns.some(({ id }) => /^(?:buys|sells)$/.test(id));
    return [...new Set([...statsOf(rows.filter(({ item }) => items.has(item)).flatMap(scalesIn)), ...(isSold ? tradeStats : [])])]; // prettier-ignore
  });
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
    sort = { by: id, down: sort.by === id ? !sort.down : !/^(?:name|source)$/.test(id) };
  }
  const sortingBy = (id: string): Sorting => ({
    order: sort.by === id ? (sort.down ? "descending" : "ascending") : undefined,
    onSort: ready ? () => sortBy(id) : undefined,
  });
  const rowOf = ({
    href,
    name,
    look,
    note,
    names,
    cells,
    source,
    danger,
    more,
    unconfirmed,
    tag,
  }: Counted): TableRow => ({
    id: href.replace(/^.*\//, "").replace("#", "-"),
    name,
    line: linked(note, names),
    tag,
    look: look ?? "",
    href,
    isFaint: source === null,
    cells: [
      ...cells.map(({ text, names: called = [], asks, note: then }, at) => ({
        text: text ? linked(text, called) : listing.columns[at]!.isPartial ? "" : "None",
        note: then,
        isLack: asks !== undefined && lackOf(asks) !== null,
      })),
      {
        text: source ?? `Unconfirmed. ${unconfirmed ?? ""}`,
        note: [danger, more].filter(Boolean).join(". "),
      },
    ],
  });
  function clear() {
    typed = "";
    picked = {};
  }
</script>

{#if rows.length > 12}
  <Filters label="Filter {label}" bind:unfolded isReady={ready}>
    <label class="typed">
      <span>Name or effect</span>
      <input type="search" bind:value={typed} autocomplete="off" spellcheck="false" />
    </label>
    <button
      type="button"
      class="link unfold opens"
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
        {#each heads as { id, label: name } (id)}
          {#if id === "source"}
            <option value={id}>Easiest to find first</option>
            <option value="-{id}">Rarest first</option>
          {:else if id !== "name"}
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
  {:else if isOnlyUnsure}{unconfirmed} unconfirmed {unconfirmed === 1 ? "item" : "items"}
  {:else}{sure.length} {sure.length === 1 ? "item" : "items"}
  {/if}
  {#if unconfirmed > 0 && !isOnlyUnsure}
    <button
      type="button"
      class="link"
      class:for-scripts={!ready}
      title={UNCONFIRMED_HINT}
      onclick={() => (unsure = !unsure)}
    >
      {unsure ? "Hide" : "Show"}
      {unconfirmed} unconfirmed
    </button>
  {/if}
  {#if changed}<button type="button" class="link" onclick={clear}>Clear filters</button>{/if}
</p>

{#if stats.length > 0}<YourCharacter {stats} />{/if}
{#if shown.length > 0}
  <div class="rows">
    <Table
      title="Name"
      {label}
      sort={sortingBy("name")}
      columns={[
        ...columns.map(({ id, label: name, isText }) => ({
          label: name,
          isText,
          // Beside the number that a player compares, a phone has room for the price.
          isExtra: id !== main && id !== "buys",
          sort: sortingBy(id),
        })),
        { label: "Where to get it", isText: true, sort: sortingBy("source") },
      ]}
      groups={[{ id: "list", rows: shown.map(rowOf) }]}
    />
  </div>
{/if}

<style>
  .unfold {
    display: none;
  }
  .count {
    margin-top: var(--space-3);
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .count .link {
    margin-left: var(--space-2);
  }
  .rows {
    margin-top: var(--space-2);
  }
  @media (min-width: 62.001rem) {
    .order {
      display: none;
    }
  }
  @media (max-width: 62rem) {
    /* The fields that it opens stand below it. */
    .unfold {
      display: block;
      flex: 1 0 100%;
      text-align: left;
    }
  }
</style>
