<script lang="ts">
  import type { Snippet } from "svelte";

  /** A list of `ListRow`, one below the other in a column and several to a line across the page. `Page` says how many. */
  const { children }: { children: Snippet } = $props();
</script>

<ul>{@render children()}</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(var(--columns, 1), minmax(0, 1fr));
    column-gap: var(--space-5);
  }
</style>
