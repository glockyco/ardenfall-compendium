<script lang="ts">
  import { page } from "$app/state";
  import type { Piece } from "./links.ts";

  /** A text with links in it. A page never links to itself. */
  const { pieces }: { pieces: readonly Piece[] } = $props();
</script>

{#each pieces as { text, href }, index (index)}{#if href && href !== page.url.pathname}<a {href}>
      {text}
    </a>{:else}{text}{/if}{/each}
