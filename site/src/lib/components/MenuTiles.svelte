<script lang="ts">
  import type { MenuEntry } from "../menu.ts";
  import MenuTile from "./MenuTile.svelte";

  interface Props {
    entries: readonly MenuEntry[];
    sizes: string;
    /** The address of the page that is open. */
    here?: string | undefined;
    isLarge?: boolean;
    onclick?: () => void;
  }
  /** The pages of a group as tiles of one size, each `--tile` high. On a phone two stand beside each other. */
  const { entries, sizes, here, isLarge = false, onclick }: Props = $props();
  /** As many in a line as leave no gap in the last one, for any number up to six. The last of seven is twice as wide. */
  const across = $derived(entries.length > 5 ? Math.ceil(entries.length / 2) : entries.length);
</script>

<ul style:--across={across}>
  {#each entries as entry (entry.href)}
    <li><MenuTile {entry} {sizes} {isLarge} {onclick} isHere={entry.href === here} /></li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(var(--across), minmax(0, 1fr));
    grid-auto-rows: var(--tile);
    gap: var(--space-2);
  }
  li:last-child:nth-child(7) {
    grid-column: span 2;
  }
  @media (max-width: 47.99rem) {
    ul {
      grid-template-columns: 1fr 1fr;
    }
    li:last-child:nth-child(odd) {
      grid-column: 1 / -1;
    }
  }
</style>
