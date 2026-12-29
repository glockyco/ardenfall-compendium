<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** What the filters are for, for screen readers. */
    label: string;
    /** The fields: a `label` with a `span` and an input or a select. The class `typed` is for the wide one. */
    children: Snippet;
    /** Whether a phone shows all fields. Undefined for so few that it always does. */
    unfolded?: boolean | undefined;
    /** Whether the page's script runs. Until then the fields only keep their room, so that the list below doesn't move. */
    isReady: boolean;
  }
  const { label, unfolded, isReady, children }: Props = $props();
</script>

<form
  class:for-scripts={!isReady}
  class:folded={unfolded === false}
  role="search"
  aria-label={label}
  onsubmit={(event) => event.preventDefault()}
>
  {@render children()}
</form>

<style>
  form {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--space-2) var(--space-3);
    margin-top: var(--space-4);
  }
  form > :global(label) {
    display: grid;
    flex: 0 1 12rem;
    gap: 0.2rem;
  }
  form > :global(.typed) {
    flex: 1 1 14rem;
    max-width: 24rem;
  }
  form :global(label > span) {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  form :global(:is(input, select)) {
    width: 100%;
    min-height: 2.75rem;
    padding: var(--space-0) var(--space-2);
    border: 1px solid var(--line-control);
    border-radius: 2px;
    background: var(--ground-deep);
    color: var(--ink);
    font: inherit;
  }
  @media (max-width: 62rem) {
    form > :global(label) {
      flex: 1 1 10rem;
    }
    form > :global(:is(.typed, .order)) {
      flex-basis: 100%;
      max-width: none;
    }
    .folded > :global(label:not(.typed)) {
      display: none;
    }
  }
</style>
