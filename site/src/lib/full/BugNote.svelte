<script lang="ts">
  import Pieces from "./Pieces.svelte";
  import type { Piece } from "./links.ts";

  interface Props {
    /** The bug in the list. One that isn't there has none. */
    href?: string;
    pieces: readonly Piece[];
    /** The last version in which somebody saw it, when it is an older one. */
    lastSeen?: string | null;
  }
  /** A known bug on the page of what it is about. */
  const { href, pieces, lastSeen = null }: Props = $props();
</script>

<p>
  {#if href}<a class="sign" {href}>Known bug</a>{:else}<span class="sign">Known bug</span>{/if}
  <Pieces {pieces} />
  {#if lastSeen}<span class="old">Last seen in version {lastSeen}.</span>{/if}
</p>

<style>
  .sign {
    display: inline-block;
    padding: 0.05rem var(--space-2) 0.15rem;
    background: var(--panel-raised);
    color: var(--ink);
    font: var(--font-label);
    text-decoration: none;
  }
  a:hover {
    color: var(--beam);
  }
  .old {
    color: var(--ink-soft);
  }
</style>
