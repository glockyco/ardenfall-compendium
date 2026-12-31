<script lang="ts">
  import type { Snippet } from "svelte";
  import Pieces from "./Pieces.svelte";
  import type { Piece } from "./links.ts";

  interface Props {
    /** The first sentence of the page. */
    pieces?: readonly Piece[];
    /** What stands before the sentence, such as the mark of its place. */
    mark?: Snippet | undefined;
    children?: Snippet | undefined;
  }
  const { pieces = [], mark, children }: Props = $props();
</script>

{#if pieces.length > 0 || children}
  <div class="opening">
    {#if pieces.length > 0}<p>{@render mark?.()}<Pieces {pieces} /></p>{/if}
    {@render children?.()}
  </div>
{/if}

<style>
  .opening {
    --reading: var(--reading-lead);
    margin-top: var(--space-3);
    font: var(--font-lead);
  }
  .opening > :global(p + p) {
    margin-top: var(--space-2);
  }
</style>
