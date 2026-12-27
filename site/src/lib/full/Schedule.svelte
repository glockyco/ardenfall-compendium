<script lang="ts">
  import ListRow from "./ListRow.svelte";
  import type { Hour } from "./rows.ts";
  import Rows from "./Rows.svelte";
  import Show from "./Show.svelte";

  interface Props {
    hours: readonly Hour[];
    chosen: string | undefined;
    onShow: ((id: string) => void) | undefined;
  }
  /** The day as a list, with the same marks as the line of hours and the map. */
  const { hours, chosen, onShow }: Props = $props();
</script>

<Rows>
  {#each hours as { id, kind, name, value, lines, spots } (id)}
    {#snippet mark()}
      <Show
        {kind}
        name="{name}, {value}"
        isChosen={id === chosen}
        onShow={onShow && spots.length > 0 ? () => onShow(id) : undefined}
      />
    {/snippet}
    <ListRow {id} {name} {value} {lines} {mark} isChosen={id === chosen} />
  {/each}
</Rows>
