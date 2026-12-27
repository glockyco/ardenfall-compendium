<script lang="ts">
  import { onMount } from "svelte";

  interface Props {
    parts: readonly { id: string; title: string }[];
    chosen: string | undefined;
  }
  /** The parts of the day. The list below it and the map show the chosen one. */
  let { parts, chosen = $bindable() }: Props = $props();
  let isReady = $state(false);
  onMount(() => (isReady = true));
</script>

<div role="group" aria-label="Time of day">
  {#each parts as { id, title } (id)}
    <button
      type="button"
      disabled={!isReady}
      aria-label={title}
      aria-pressed={id === chosen}
      onclick={() => (chosen = id)}
    >
      {title.split(" to ")[0]}
    </button>
  {/each}
</div>

<style>
  div {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    gap: 2px;
    margin-bottom: var(--space-2);
  }
  button {
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: var(--panel);
    color: var(--ink-soft);
    font: inherit;
    cursor: pointer;
  }
  button:hover {
    color: var(--beam);
  }
  [aria-pressed="true"] {
    background: var(--panel-raised);
    box-shadow: inset 0 -4px var(--beam);
    color: var(--ink);
    font-weight: 800;
  }
  button:focus-visible {
    outline-offset: -3px;
  }
</style>
