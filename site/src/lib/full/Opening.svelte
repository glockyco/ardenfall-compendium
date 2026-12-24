<script lang="ts">
  import type { Snippet } from "svelte";
  import Doubt from "./Doubt.svelte";
  import Pieces from "./Pieces.svelte";
  import type { Piece } from "./links.ts";

  interface Props {
    /** The first sentence of the page. */
    pieces?: readonly Piece[];
    unconfirmed?: string | null | undefined;
    /** What stands before the sentence, such as the mark of its place. */
    mark?: Snippet | undefined;
    children?: Snippet | undefined;
  }
  const { pieces = [], unconfirmed, mark, children }: Props = $props();
</script>

{#if pieces.length > 0 || unconfirmed || children}
  <div class="opening">
    {#if pieces.length > 0}<p>{@render mark?.()}<Pieces {pieces} /></p>{/if}
    {@render children?.()}
    {#if unconfirmed}<p class="doubt"><Doubt text={unconfirmed} /></p>{/if}
  </div>
{/if}

<style>
  .opening {
    max-width: 46rem;
    margin-top: var(--space-3);
    font-size: var(--text-lead);
    line-height: 1.4;
  }
  .opening > :global(p + p) {
    margin-top: var(--space-2);
  }
  .doubt {
    font-size: var(--text);
  }
</style>
