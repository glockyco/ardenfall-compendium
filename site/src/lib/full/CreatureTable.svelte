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
  const orders = (
    [
      ["level", "Level, lowest first"],
      ["-level", "Level, highest first"],
      ["health", "Health, lowest first"],
      ["-health", "Health, highest first"],
      ["damage", "Damage per hit, lowest first"],
      ["-damage", "Damage per hit, highest first"],
      ["name", "Name, A to Z"],
      ["-name", "Name, Z to A"],
    ] as const
  ).map(([code, label]) => ({ code, label }));
  const labels = { level: "Level", health: "Health", damage: PER_HIT };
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
    cells: [
      row.level.text,
      row.health.text,
      row.damage > 0 ? { text: `up to ${row.damage}`, note: row.how } : "None",
      row.weakness,
    ],
  });
</script>

<Table
  title="Name"
  label="Creatures"
  sort={sortingBy("name")}
  lead={by === "name" ? "Level" : labels[by]}
  orders={{ options: orders, value: order, onOrder: (code) => (order = code), isReady }}
  columns={[
    { label: labels.level, sort: sortingBy("level") },
    { label: labels.health, sort: sortingBy("health") },
    { label: labels.damage, sort: sortingBy("damage") },
    { label: "Weakness", isText: true, isNamed: true },
  ]}
  groups={[{ id: "creatures", rows: sorted.map(rowOf) }]}
/>
