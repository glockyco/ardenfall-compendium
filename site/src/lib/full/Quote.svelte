<script lang="ts">
  import type { Snippet } from "svelte";
  import { typeset } from "./links.ts";

  /** The game's own words, with where they stand below them. */
  interface Props {
    text: string;
    /** Whether it stands among instructions, which it must not outweigh. */
    isSmall?: boolean;
    children?: Snippet;
  }
  const { text, isSmall = false, children }: Props = $props();
</script>

<blockquote class:small={isSmall}>
  <p class="spoken">{typeset([{ text }])[0]!.text}</p>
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
  .small {
    margin-block: var(--space-2);
  }
  .small p {
    font-size: var(--text);
  }
  footer {
    margin-top: var(--space-1);
  }
</style>
