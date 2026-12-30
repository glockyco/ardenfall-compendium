<script lang="ts">
  import Table from "../Table.svelte";

  interface Keys {
    title: string;
    rows: [does: string, keyboard: string, controller: string | null][];
  }
  const { keys }: { keys: readonly Keys[] } = $props();
</script>

<Table
  title="Action"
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
