<script lang="ts">
  import type { Snippet } from "svelte";

  /** A row that a reader opens, over the whole width of its list, such as a reply with what comes of it. */
  interface Props {
    id?: string | undefined;
    open?: boolean;
    /** What the row says, with what it takes in `small` below it. A link in it would lead away by mistake. */
    label: Snippet;
    children: Snippet;
  }
  const { id, open = false, label, children }: Props = $props();
</script>

<li>
  <!-- With `open` as a value, Svelte would undo what the reader did before the scripts ran. -->
  {#if open}<details {id} open>{@render inside()}</details>
  {:else}<details {id}>{@render inside()}</details>{/if}
</li>
{#snippet inside()}
  <summary class="opens"><span>{@render label()}</span></summary>
  <div>{@render children()}</div>
{/snippet}

<style>
  li {
    border-top: 1px solid var(--line);
  }
  li:last-child {
    border-bottom: 1px solid var(--line);
  }
  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    min-height: 2.75rem;
    padding: var(--space-0) 0;
    color: var(--link);
    font: var(--font-name);
    list-style: none;
    cursor: pointer;
    transition: color var(--quick);
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary:hover {
    color: var(--beam);
  }
  summary :global(small) {
    display: block;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  details > div {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    padding-bottom: var(--space-3);
  }
</style>
