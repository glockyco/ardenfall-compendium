<script lang="ts">
  import Face from "./Face.svelte";
  import type { Change } from "./factions.server.ts";
  import Icon from "./Icon.svelte";
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import Rows from "./Rows.svelte";

  /** What changes a reputation, a row for each, with the number on the right. */
  const { changes }: { changes: readonly Change[] } = $props();
</script>

<Rows>
  {#each changes as { id, kind, name, href, lines, points, face, look } (id)}
    <ListRow {name} {href} value={points} {lines}>
      {#snippet mark()}
        {#if face}<Face picture={face} />
        {:else}
          <span>
            {#if look}<Icon {look} size={29} />{:else}<KindIcon id={kind} />{/if}
          </span>
        {/if}
      {/snippet}
    </ListRow>
  {/each}
</Rows>

<style>
  /* As wide as a face, so that everything stands in one line. */
  span {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
  }
</style>
