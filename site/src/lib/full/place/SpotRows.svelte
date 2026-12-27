<script lang="ts">
  import ListRow from "../ListRow.svelte";
  import { isFilling } from "../photos.ts";
  import type { PlaceRow } from "../rows.ts";
  import Rows from "../Rows.svelte";
  import Show from "../Show.svelte";
  import type { Shows } from "./PlaceFrame.svelte";

  /** Rows with a picture, a price or hours, and what sets them apart. Their marks stand on the map beside them. */
  const { rows, shows }: { rows: readonly PlaceRow[]; shows: Shows } = $props();
</script>

<Rows>
  {#each rows as { id, kind, name, href, look, many, value, unit, lines, tags, spots } (id)}
    {#snippet mark()}
      <Show
        {kind}
        {name}
        isChosen={id === shows.chosen}
        onShow={shows.onShow && spots.length > 0 ? () => shows.onShow!(id) : undefined}
      />
    {/snippet}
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
      isChosen={id === shows.chosen}
      mark={spots.length > 0 && (look === undefined || isFilling(look) || shows.onShow)
        ? mark
        : undefined}
    />
  {/each}
</Rows>
