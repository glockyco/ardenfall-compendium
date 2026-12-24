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

<details {open} ontoggle={(event) => onToggle?.(event.currentTarget.open)}>
  <summary>{title}</summary>
  <div>{@render children()}</div>
</details>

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
