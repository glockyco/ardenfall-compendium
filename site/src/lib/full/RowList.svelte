<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import { isFilling } from "./photos.ts";
  import type { Row } from "./rows.ts";
  import Rows from "./Rows.svelte";

  const { rows }: { rows: readonly Row[] } = $props();
  /** Those that a player walks to come first. */
  const sorted = $derived(rows.toSorted((a, b) => Number(!!a.way) - Number(!!b.way)));
</script>

<Rows>
  {#each sorted as { id, kind, name, href, look, many, lines, lock, way, crime, unconfirmed } (id)}
    {#snippet mark()}<KindIcon id={kind} unconfirmed={unconfirmed !== undefined} />{/snippet}
    <ListRow
      {id}
      {name}
      {href}
      {many}
      lines={[...lines, ...(lock ? [lock] : []), ...(way ? [way] : [])]}
      tags={crime ? [{ text: crime, isCrime: true }] : []}
      {look}
      mark={look && !isFilling(look) ? undefined : mark}
    />
  {/each}
</Rows>
