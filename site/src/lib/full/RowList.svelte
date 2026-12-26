<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import Pieces from "./Pieces.svelte";
  import { isFigure, isView } from "./photos.ts";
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
  /** Pictures that have room for the mark in their corner. */
  const isPicture = (look: Row["look"]) => isView(look) || isFigure(look);
  const wordsOf = ({ way }: Row) => way?.map(({ text }) => text).join("") ?? "";
  /** One sentence above all rows with the same way. Those that a player walks to come first and need none. */
  const groups = $derived(
    [...Map.groupBy(rows, wordsOf)].toSorted(([a], [b]) => Number(a !== "") - Number(b !== "")),
  );
</script>

{#each groups as [words, same] (words)}
  {#if same[0]?.way}<p><Pieces pieces={same[0].way} /></p>{/if}
  <Rows>
    {#each same as { id, kind, name, href, look, many, lines, lock, crime, unconfirmed, spots } (id)}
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
        look={onShow && !isPicture(look) ? undefined : look}
        mark={!onShow && look && !isPicture(look) ? undefined : mark}
      />
    {/each}
  </Rows>
{/each}

<style>
  p {
    margin: var(--space-3) 0 var(--space-1);
  }
</style>
