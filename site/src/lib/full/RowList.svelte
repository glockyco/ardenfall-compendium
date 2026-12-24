<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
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
</script>

<Rows>
  {#each rows as { id, kind, name, href, icon, many, lines, lock, crime, unconfirmed, spots } (id)}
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
      lines={lock ? [...lines, lock] : lines}
      tags={crime ? [{ text: crime, isCrime: true }] : []}
      isChosen={id === chosen}
      icon={onShow ? undefined : icon}
      mark={!onShow && icon ? undefined : mark}
    />
  {/each}
</Rows>
