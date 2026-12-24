<script lang="ts">
  import type { Piece } from "./links.ts";

  /** A text with links in it. */
  const { pieces }: { pieces: readonly Piece[] } = $props();
</script>

{#each pieces as { text, href }, index (index)}{#if href}<a {href}>
      {text}
    </a>{:else}{text}{/if}{/each}
