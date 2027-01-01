<script lang="ts">
  import { onMount } from "svelte";
  import Filters from "./Filters.svelte";
  import { lackOf, ownSkill, shareFor, statsOf } from "./character/learned.svelte.ts";
  import { askedFor, paidFor, tradeStats } from "./character/selling.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import { type Counted, countedFor, filtered, type Listing, queryOf, type Row, scalesIn, sorted } from "./listing.ts"; // prettier-ignore
  import { linked, type Named } from "./links.ts";
  import ListCount from "./ListCount.svelte";
  import Table from "./Table.svelte";
  import type { Sorting, TableRow } from "./table.ts";
  import { NO_WAY } from "./words.ts";
  import Part from "./Part.svelte";

  interface Props {
    listing: Listing;
    label: string;
    /** The page that says more about all of them. */
    more?: Named | undefined;
  }
  const { listing, label, more }: Props = $props();
  const { columns, filters, rows, first } = $derived(listing);
  const NEAR = $derived(`${label} near the start`);
  /** What a new character compares. */
  const few = $derived(columns.flatMap(({ id }, at) => (/^(?:per-second|damage|skill)$/.test(id) ? [at] : []))); // prettier-ignore

  let typed = $state("");
  let picked = $state<Record<string, string>>({});
  // Each list gets a component of its own.
  // svelte-ignore state_referenced_locally
  let sort = $state({ ...listing.sort });
  /** Whether a phone shows the filters, which take half of its screen. */
  let unfolded = $state(false);
  const active = $derived(Object.values(picked).filter(Boolean).length);
  /** Whether the list shows what nobody can get, too. */
  let isAll = $state(false);
  /** Without scripts the list stands in its first order and shows no controls. */
  let ready = $state(false);

  /** With the numbers of the reader's character, by which the list also sorts. */
  const count = (row: Row) => countedFor(row, shareFor, (scale) => lackOf(scale) !== null, paidFor, askedFor); // prettier-ignore
  const counted = $derived(rows.map(count));
  const near = $derived(sorted(first.map(count), columns, listing.sort));
  const found = $derived(sorted(filtered(counted, picked, typed), columns, sort));
  const obtainable = $derived(found.filter(({ source }) => source));
  const shown = $derived(isAll ? found : obtainable);
  const changed = $derived(typed !== "" || Object.values(picked).some(Boolean));
  const heads = $derived([
    { id: "name", label: "Name" },
    ...columns,
    { id: "source", label: "Where to get it" },
  ]);
  /** The number that a phone shows: the one that the reader sorts by, and else the one that players compare first. */
  const main = $derived(
    columns.find(({ id, isText }) => id === sort.by && !isText) ??
      columns.find(({ id }) => id === listing.main),
  );
  const orders = $derived(
    heads.flatMap(({ id, label: name }) =>
      id === "source"
        ? [
            { code: id, label: "Easiest to find first" },
            { code: `-${id}`, label: "Rarest first" },
          ]
        : id === "name"
          ? [
              { code: id, label: `${name}, A to Z` },
              { code: `-${id}`, label: `${name}, Z to A` },
            ]
          : [
              { code: `-${id}`, label: `${name}, highest first` },
              { code: id, label: `${name}, lowest first` },
            ],
    ),
  );
  /** What the numbers in view follow. A list of one kind of weapon needs only one skill. */
  const stats = $derived.by(() => {
    const items = new Set(shown.map(({ item }) => item));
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
  /** The word for the number of the column, such as "armor" for the physical one, because a list can show another number. */
  function laterOf(cells: Counted["cells"]): string | undefined {
    const at = cells.findIndex(({ asks, note }) => !asks && note);
    const name = listing.columns[at]?.label.toLowerCase();
    const word = name?.includes(" per ") ? name : name?.split(" ").at(-1);
    return word && cells[at]!.note!.replace(" with ", ` ${word} with `);
  }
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
    tag,
  }: Counted): TableRow => ({
    id: href.replace(/^.*\//, "").replace("#", "-"),
    name,
    line: linked(note, names),
    tag,
    look: look ?? "",
    href,
    isFaint: source === null,
    later: laterOf(cells),
    cells: [
      ...cells.map(({ text, names: called = [], asks, note: then }, at) => ({
        text: text ? linked(text, called) : listing.columns[at]!.isPartial ? "" : "None",
        ...(asks !== undefined && lackOf(asks) !== null
          ? { note: ownSkill(asks), isLack: true }
          : { note: then }),
      })),
      {
        text: source ?? `${NO_WAY}.`,
        note: [danger, more].filter(Boolean).join(". "),
      },
    ],
  });
  function clear() {
    typed = "";
    picked = {};
  }
</script>

{#if near.length > 0}
  <Part id="first" title={NEAR}>
    <Table
      title="Name"
      label={NEAR}
      lead={columns[few[0]!]?.label ?? null}
      columns={[
        ...few.map((at) => ({ label: columns[at]!.label })),
        { label: "Where to get it", isText: true },
      ]}
      groups={[
        {
          id: "first-list",
          rows: near.map(rowOf).map((row) => ({
            ...row,
            id: `first-${row.id}`,
            cells: [...few.map((at) => row.cells[at]!), row.cells.at(-1)!],
          })),
        },
      ]}
    />
  </Part>
  <h2 class="all">All {label.toLowerCase()}</h2>
{/if}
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
      Filters{active > 0 ? ` (${active})` : ""}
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
  </Filters>
{/if}

<ListCount
  count={obtainable.length}
  word="item"
  unobtainable={found.length - obtainable.length}
  bind:isAll
  isReady={ready}
>
  {#if changed}<button type="button" class="link" onclick={clear}>Clear filters</button>{/if}
  {#if more}<a href={more.href}>{more.name}</a>{/if}
</ListCount>

{#if stats.length > 0}<YourCharacter {stats} />{/if}
{#if shown.length > 0}
  <div class="rows">
    <Table
      title="Name"
      {label}
      sort={sortingBy("name")}
      lead={main?.label ?? null}
      orders={{
        options: orders,
        value: code,
        onOrder: (value) => (sort = { by: value.replace(/^-/, ""), down: value[0] === "-" }),
        isReady: ready,
      }}
      columns={[
        ...columns.map(({ id, label: name, isText }) => ({
          label: name,
          isText,
          sort: sortingBy(id),
        })),
        { label: "Where to get it", isText: true, sort: sortingBy("source") },
      ]}
      groups={[{ id: "list", rows: shown.map(rowOf) }]}
    />
  </div>
{/if}

<style>
  .all {
    margin-top: var(--space-part);
  }
  .unfold {
    display: none;
  }
  .rows {
    margin-top: var(--space-2);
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
