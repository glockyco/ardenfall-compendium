<script lang="ts">
  import { useDone } from "./done.svelte.ts";

  /** The box in which a reader ticks a quest. It needs scripts, so it shows once they run. */
  interface Props {
    quest: string;
    name: string;
    /** Whether the word stands beside the box, where nothing else says what it is for. */
    isNamed?: boolean;
  }
  const { quest, name, isNamed = false }: Props = $props();
  const done = useDone();
</script>

<label class:waiting={!done.isReady} class:named={isNamed} title="This browser remembers it">
  <input
    type="checkbox"
    checked={done.has(quest)}
    aria-label="{name}: done"
    onchange={() => done.toggle(quest)}
  />
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.6 5L19.5 6" /></svg>
  {#if isNamed}<span aria-hidden="true">Done</span>{/if}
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
  label:hover input {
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
