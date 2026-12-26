<script lang="ts">
  import { page } from "$app/state";
  import type { Piece } from "./links.ts";
  import { firstInPart, withStats } from "./statlinks.ts";

  /** A text with links in it, also to the attributes and skills that it names. A page never links to itself. */
  const { pieces }: { pieces: readonly Piece[] } = $props();
  const isFirst = firstInPart();
  const shown = $derived(withStats(pieces, (href) => href !== page.url.pathname && isFirst(href)));
</script>

{#each shown as { text, href }, index (index)}{#if href && href !== page.url.pathname}<a {href}>
      {text}
    </a>{:else}{text}{/if}{/each}
