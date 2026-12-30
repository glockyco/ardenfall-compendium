<script lang="ts">
  import KindIcon from "../KindIcon.svelte";
  import ListRow from "../ListRow.svelte";
  import type { PlaceRow } from "../rows.ts";
  import Rows from "../Rows.svelte";

  /** Rows with a picture, a price or hours, and what sets them apart. Their marks stand on the map beside them. */
  const { rows }: { rows: readonly PlaceRow[] } = $props();
</script>

<Rows>
  {#each rows as { id, kind, name, href, look, many, value, unit, lines, tags, spots } (id)}
    {#snippet mark()}<KindIcon id={kind} />{/snippet}
    <ListRow
      {id}
      {name}
      {href}
      {look}
      {many}
      {value}
      {unit}
      {lines}
      tags={tags ?? []}
      mark={spots.length > 0 ? mark : undefined}
    />
  {/each}
</Rows>
