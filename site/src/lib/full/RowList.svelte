<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import { isFilling } from "./photos.ts";
  import type { Row } from "./rows.ts";
  import Rows from "./Rows.svelte";
  import Show from "./Show.svelte";

  interface Props {
    rows: readonly Row[];
    /** The id of the row that the map shows. */
    chosen?: string | undefined;
    /** Shows one on the map beside the list. */
    onShow?: ((id: string) => void) | undefined;
  }
  const { rows, chosen, onShow }: Props = $props();
  /** Those that a player walks to come first. */
  const sorted = $derived(rows.toSorted((a, b) => Number(!!a.way) - Number(!!b.way)));
</script>

<Rows>
  {#each sorted as { id, kind, name, href, look, many, lines, lock, way, crime, unconfirmed, spots } (id)}
    {#snippet mark()}
      {#if onShow && spots.length > 0}
        <Show
          {kind}
          {name}
          unconfirmed={unconfirmed !== undefined}
          isChosen={id === chosen}
          onShow={() => onShow(id)}
        />
      {:else}<KindIcon id={kind} unconfirmed={unconfirmed !== undefined} />{/if}
    {/snippet}
    <ListRow
      {id}
      {name}
      {href}
      {many}
      lines={[...lines, ...(lock ? [lock] : []), ...(way ? [way] : [])]}
      tags={crime ? [{ text: crime, isCrime: true }] : []}
      isChosen={id === chosen}
      look={onShow && !isFilling(look) ? undefined : look}
      mark={!onShow && look && !isFilling(look) ? undefined : mark}
    />
  {/each}
</Rows>
