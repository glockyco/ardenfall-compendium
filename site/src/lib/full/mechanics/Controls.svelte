<script lang="ts">
  import { keys } from "#lib/guide/mechanics.ts";
  import Table from "../Table.svelte";
</script>

<Table
  title="What you do"
  columns={[
    { label: "Keyboard and mouse", isText: true },
    { label: "Controller", isText: true },
  ]}
  groups={keys.map(({ title, rows }) => ({
    id: title.toLowerCase().replaceAll(" ", "-"),
    title,
    rows: rows.map(([name, ...cells]) => ({
      id: name.toLowerCase().replaceAll(" ", "-"),
      name,
      cells: cells.map((cell) => cell ?? ""),
    })),
  }))}
/>
