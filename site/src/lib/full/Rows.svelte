<script lang="ts">
  import type { Snippet } from "svelte";

  /** A list of `ListRow`. `wide` puts one row to a line, for rows that say more than a line. */
  const { wide = false, children }: { wide?: boolean; children: Snippet } = $props();
</script>

<ul class:wide>{@render children()}</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(
      var(--columns, auto-fill),
      minmax(min(var(--least, 18rem), 100%), 1fr)
    );
    column-gap: var(--space-4);
  }
  .wide {
    grid-template-columns: minmax(0, 1fr);
  }
</style>
