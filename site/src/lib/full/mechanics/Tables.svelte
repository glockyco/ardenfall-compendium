<script lang="ts">
  import type { ComponentProps } from "svelte";
  import Table from "../Table.svelte";

  /** One or two tables beside each other. */
  const { tables, isShort = false }: { tables: ComponentProps<typeof Table>[]; isShort?: boolean } =
    $props();
</script>

<div class="tables">
  {#each tables as table (table.title)}<Table {...table} {isShort} />{/each}
</div>

<style>
  .tables {
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  /* Over the whole page, the numbers would stand far from their names. So the tables have the columns of `Page`. */
  @media (min-width: 62.01rem) {
    .tables {
      grid-template-columns: repeat(12, minmax(0, 1fr));
      align-items: start;
    }
    .tables > :global(:first-child) {
      grid-column: span 7;
    }
    .tables > :global(:last-child:not(:first-child)) {
      grid-column: span 5;
    }
  }
</style>
