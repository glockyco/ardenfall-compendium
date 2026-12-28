<script lang="ts">
  import { isReady } from "./learned.svelte.ts";

  interface Props {
    /** What it chooses, for screen readers. */
    name: string;
    isPicked: boolean;
    /** Whether no more can be chosen until another one is given up. */
    isFull?: boolean;
    /** What stands on it, such as `Major skill`. */
    label?: string;
    onPick: () => void;
  }
  /** Chooses one of several things for the reader's character, or gives it up again. */
  const { name, isPicked, isFull = false, label = "Choose", onPick }: Props = $props();
</script>

<button
  type="button"
  aria-pressed={isPicked}
  aria-label="{label}: {name}"
  class:full={isFull && !isPicked}
  disabled={!isReady() || (isFull && !isPicked)}
  onclick={onPick}
>
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" /></svg>
  {label}
</button>

<style>
  button {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--link);
    font: inherit;
    font-size: var(--text-small);
    white-space: nowrap;
    cursor: pointer;
  }
  svg {
    width: 1.375rem;
    height: 1.375rem;
    padding: 0.125rem;
    border: 1px solid var(--line-control);
    fill: none;
    stroke: transparent;
    stroke-width: 2.5;
  }
  [aria-pressed="true"] {
    color: var(--ink);
    font-weight: 800;
  }
  [aria-pressed="true"] svg {
    border-color: var(--beam);
    background: var(--beam);
    stroke: var(--ink-dark);
  }
  button:hover:not(:disabled) {
    color: var(--beam);
  }
  .full {
    color: var(--ink-soft);
    opacity: 0.6;
    cursor: default;
  }
</style>
