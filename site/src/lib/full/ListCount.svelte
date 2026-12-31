<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** How many of them a player can get. */
    count: number;
    /** What one of them is called, such as `item`. */
    word: string;
    /** How many more only the files of the game have. */
    unobtainable: number;
    /** Whether the list shows those too. */
    isAll: boolean;
    isReady: boolean;
    children?: Snippet;
  }
  /** How long a list is, with the button for what nobody can get. The list leaves that out by itself. */
  let { count, word, unobtainable, isAll = $bindable(), isReady, children }: Props = $props();
  const shown = $derived(isAll ? count + unobtainable : count);
</script>

<p role="status">
  {shown === 0 ? "No matches" : `${shown} ${word}${shown === 1 ? "" : "s"}`}
  {#if unobtainable > 0}
    <button
      type="button"
      class="link"
      class:for-scripts={!isReady}
      onclick={() => (isAll = !isAll)}
    >
      {isAll ? "Hide" : "Show"}
      {unobtainable}{isAll ? "" : " more"} that you can't get
    </button>
  {/if}
  {@render children?.()}
</p>

<style>
  p {
    margin-top: var(--space-3);
    color: var(--ink-soft);
    font: var(--font-small);
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-0) var(--space-3);
  }
</style>
