<script lang="ts">
  import type { Snippet } from "svelte";

  /** A list of `ListRow`, one below the other in a column and several to a line across the page. `Page` says how many. */
  const { children }: { children: Snippet } = $props();
</script>

<div><ul>{@render children()}</ul></div>

<style>
  /* The rows have room above and below them, for the area of a chosen one. It would add to the space around the list. */
  div {
    display: flow-root;
  }
  ul {
    margin-block: calc(-1 * var(--space-0)) calc(-1 * var(--space-2));
    display: grid;
    grid-template-columns: repeat(var(--columns, 1), minmax(0, 1fr));
    column-gap: var(--space-5);
  }
</style>
