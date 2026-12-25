<script lang="ts">
  import type { Snippet } from "svelte";

  /** The game's own words, with where they stand below them. */
  const { text, children }: { text: string; children?: Snippet } = $props();
</script>

<blockquote>
  <p>{text}</p>
  {#if children}<footer>{@render children()}</footer>{/if}
</blockquote>

<style>
  blockquote {
    max-width: 44rem;
    margin-top: var(--space-3);
    padding-left: var(--space-3);
    border-left: 3px solid var(--accent);
  }
  p {
    font-size: var(--text-lead);
    font-style: italic;
    line-height: 1.4;
  }
  footer {
    margin-top: var(--space-1);
  }
</style>
