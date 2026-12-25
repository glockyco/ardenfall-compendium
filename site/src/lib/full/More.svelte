<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** Such as `16 more` or `3 unconfirmed`. */
    title: string;
    open?: boolean;
    onToggle?: ((isOpen: boolean) => void) | undefined;
    children: Snippet;
  }
  const { title, open = false, onToggle, children }: Props = $props();
</script>

<!-- Tells at the start too, because a reader can unfold it before the scripts run. -->
{#snippet inside()}
  <summary>{title}</summary>
  <div {@attach (node) => onToggle?.(node.closest("details")!.open)}>{@render children()}</div>
{/snippet}

<!-- With `open` as a value, Svelte would undo what the reader did before the scripts ran. -->
{#if open}
  <details open ontoggle={(event) => onToggle?.(event.currentTarget.open)}>
    {@render inside()}
  </details>
{:else}
  <details ontoggle={(event) => onToggle?.(event.currentTarget.open)}>{@render inside()}</details>
{/if}

<style>
  details {
    margin-top: var(--space-1);
  }
  /* The same colour, weight and arrow as the folds of the quest guide. */
  summary {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: fit-content;
    min-height: 2.75rem;
    color: var(--link);
    font-weight: 800;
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
  summary::after {
    content: "";
    flex: none;
    width: 0.6rem;
    height: 0.6rem;
    border: solid currentColor;
    border-width: 0 2.5px 2.5px 0;
    rotate: 45deg;
    translate: 0 -0.15rem;
  }
  [open] > summary::after {
    rotate: 225deg;
    translate: 0 0.15rem;
  }
  div {
    padding: var(--space-1) 0 var(--space-2);
  }
  @media (prefers-reduced-motion: no-preference) {
    summary::after {
      transition:
        rotate var(--calm) var(--ease),
        translate var(--calm) var(--ease);
    }
  }
</style>
