<script lang="ts">
  import { page } from "$app/state";
  import type { Piece } from "./links.ts";
  import Secret from "./Secret.svelte";
  import { askedText } from "./character/selling.ts";
  import { kept } from "./words.ts";
  import { firstInPart, withStats } from "./statlinks.ts";

  interface Props {
    pieces: readonly Piece[];
    /** For a row of a table, which nobody reads from the first one on. It links what the rows above it link too. */
    isRow?: boolean;
  }
  /** A text with links in it, also to the attributes and skills that it names. A page never links to itself. */
  const { pieces, isRow = false }: Props = $props();
  const isFirst = firstInPart();
  const space = " ";
  const isLinked = (href: string) => href !== page.url.pathname && (isRow || isFirst(href));
  const shown = $derived(
    withStats(pieces, isLinked).map((piece) => ({
      ...piece,
      text: kept(piece.asks ? askedText(piece.asks) : piece.text),
    })),
  );
</script>

{#each shown as { text, href, secret, isCrime }, index (index)}{#if secret}{#if index > 0}{space}{/if}<Secret
      {...secret}
    />{:else if href && href !== page.url.pathname}<a {href}>
      {text}
    </a>{:else if isCrime}<b>{text}</b>{:else}{text}{/if}{/each}

<style>
  b {
    color: var(--tone-crime);
    white-space: nowrap;
  }
</style>
