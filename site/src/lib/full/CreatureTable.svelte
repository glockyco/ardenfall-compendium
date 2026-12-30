<script lang="ts">
  import { onMount } from "svelte";
  import type { CreatureRow } from "./creatures.server.ts";
  import { PER_HIT } from "./effects.ts";
  import Table from "./Table.svelte";
  import type { Sorting, TableRow } from "./table.ts";

  /** Every creature with the numbers by which a player tells whether to fight it, in the order that the reader wants. */
  const { rows }: { rows: readonly CreatureRow[] } = $props();

  type By = "name" | "level" | "health" | "damage";
  /** A range counts with its lowest number from the bottom up, and with its highest from the top down. */
  const worth: Record<Exclude<By, "name">, (row: CreatureRow, isDown: boolean) => number> = {
    level: ({ level }, isDown) => (isDown ? level.to : level.from),
    health: ({ health }, isDown) => (isDown ? health.to : health.from),
    damage: ({ damage }) => damage,
  };
  const orders: readonly [code: string, title: string][] = [
    ["level", "Level, lowest first"],
    ["-level", "Level, highest first"],
    ["health", "Health, lowest first"],
    ["-health", "Health, highest first"],
    ["damage", "Damage per hit, lowest first"],
    ["-damage", "Damage per hit, highest first"],
    ["name", "Name, A to Z"],
    ["-name", "Name, Z to A"],
  ];
  let order = $state("level");
  let isReady = $state(false);
  onMount(() => (isReady = true));

  const isDown = $derived(order.startsWith("-"));
  const by = $derived(order.replace("-", "") as By);
  const sorted = $derived(
    rows.toSorted((a, b) => {
      const names = a.name.localeCompare(b.name, "en");
      if (by === "name") return isDown ? -names : names;
      const [one, other] = [worth[by](a, isDown), worth[by](b, isDown)];
      return (isDown ? other - one : one - other) || names;
    }),
  );
  const sortingBy = (id: By): Sorting => ({
    order: by === id ? (isDown ? "descending" : "ascending") : undefined,
    onSort: isReady ? () => (order = by === id && !isDown ? `-${id}` : id) : undefined,
  });
  const rowOf = (row: CreatureRow): TableRow => ({
    id: `numbers-${row.address}`,
    name: row.name,
    href: `/creatures/${row.address}`,
    look: row.look ?? "",
    note: row.isUnconfirmed ? "unconfirmed" : null,
    isFaint: row.isUnconfirmed,
    cells: [
      row.level.text,
      row.health.text,
      row.damage > 0 ? { text: `up to ${row.damage}`, note: row.how } : "None",
      row.weakness,
    ],
  });
</script>

<label class:for-scripts={!isReady}>
  <span>Sort by</span>
  <select bind:value={order}>
    {#each orders as [code, title] (code)}<option value={code}>{title}</option>{/each}
  </select>
</label>
<Table
  title="Name"
  label="Creatures"
  sort={sortingBy("name")}
  columns={[
    { label: "Level", sort: sortingBy("level") },
    { label: "Health", sort: sortingBy("health") },
    { label: PER_HIT, sort: sortingBy("damage") },
    { label: "Weakness", isText: true, isNamed: true },
  ]}
  groups={[{ id: "creatures", rows: sorted.map(rowOf) }]}
/>

<style>
  /* The head of the table sorts where a page has room for one. */
  label {
    display: none;
  }
  @media (max-width: 62rem) {
    label {
      display: grid;
      gap: 0.2rem;
      max-width: 24rem;
      margin-bottom: var(--space-2);
    }
  }
  span {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  select {
    min-height: 2.75rem;
    padding: var(--space-0) var(--space-2);
    border: 1px solid var(--line-control);
    border-radius: 2px;
    background: var(--ground-deep);
    color: var(--ink);
    font: inherit;
  }
</style>
