<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import type { Hour } from "./rows.ts";
  import Rows from "./Rows.svelte";

  /** The day as a list, with the same marks as the line of hours and the map. */
  const { hours }: { hours: readonly Hour[] } = $props();
</script>

<Rows>
  {#each hours as { id, kind, name, value, lines } (id)}
    {#snippet mark()}<KindIcon id={kind} />{/snippet}
    <ListRow {id} {name} {value} {lines} {mark} called={value} />
  {/each}
</Rows>
