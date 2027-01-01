<script lang="ts">
  interface Props {
    isOn: boolean;
    onchange: () => void;
    /** What it ticks, for screen readers. */
    label: string;
    /** The word beside the box, where nothing else says what it is for. */
    word?: string | undefined;
    title?: string | undefined;
    /** Whether the page's script runs. Until then the box only keeps its room. */
    isReady: boolean;
  }
  /** The box that a reader ticks. */
  const { isOn, onchange, label, word, title, isReady }: Props = $props();
</script>

<label class:waiting={!isReady} class:named={word} {title}>
  <input type="checkbox" checked={isOn} aria-label={label} {onchange} />
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.6 5L19.5 6" /></svg>
  {#if word}<span aria-hidden="true">{word}</span>{/if}
</label>

<style>
  label {
    position: relative;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    cursor: pointer;
  }
  .named {
    display: flex;
    gap: var(--space-2);
    width: auto;
    padding: 0 var(--space-3) 0 var(--space-2);
    background: var(--panel-raised);
    clip-path: var(--chipped);
  }
  .named:hover {
    color: var(--beam);
  }
  .named svg {
    left: calc(var(--space-2) + 0.125rem);
  }
  .waiting {
    visibility: hidden;
  }
  input {
    appearance: none;
    width: 1.625rem;
    height: 1.625rem;
    margin: 0;
    border: 2px solid var(--line-control);
    border-radius: 2px;
    background: var(--ground-deep);
    cursor: inherit;
  }
  input:checked {
    border-color: var(--accent);
    background: var(--accent);
  }
  label:hover input:not(:checked) {
    border-color: var(--beam);
  }
  svg {
    position: absolute;
    width: 1.375rem;
    height: 1.375rem;
    fill: none;
    stroke: var(--ink-dark);
    stroke-width: 3.5;
    opacity: 0;
    pointer-events: none;
  }
  input:checked + svg {
    opacity: 1;
  }
</style>
