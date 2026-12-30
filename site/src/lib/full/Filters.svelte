<script lang="ts">
  import type { Snippet } from "svelte";
  import AwayLine from "./AwayLine.svelte";

  interface Props {
    /** What the filters are for, for screen readers. */
    label: string;
    /** The fields: a `label` with a `span` and an input or a select. The class `typed` is for the wide one. */
    children: Snippet;
    /** Whether a phone shows all fields. Without it, it always does, because there are few. */
    unfolded?: boolean;
    /** Whether the page's script runs. Until then the fields only keep their room, so that the list below doesn't move. */
    isReady: boolean;
  }
  let { label, unfolded = $bindable(true), isReady, children }: Props = $props();
  let form = $state<HTMLElement>();
  /** Back to the fields, which lie screens above on a phone. */
  function open() {
    unfolded = true;
    form!.scrollIntoView();
    form!.tabIndex = -1;
    form!.focus({ preventScroll: true });
  }
</script>

<form
  bind:this={form}
  class:for-scripts={!isReady}
  class:folded={!unfolded}
  role="search"
  aria-label={label}
  onsubmit={(event) => event.preventDefault()}
>
  {@render children()}
</form>
{#if form && isReady}
  <AwayLine target={form} around={form.parentElement!} onclick={open}>
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3 4h14l-5.500 6.500V17l-3-2v-4.500z" />
    </svg>
    Filters
  </AwayLine>
{/if}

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
