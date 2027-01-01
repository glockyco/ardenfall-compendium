<script lang="ts" generics="Id extends string | undefined">
  import { onMount } from "svelte";
  import KindIcon from "./KindIcon.svelte";

  interface Props {
    /** What they switch, for screen readers. */
    label: string;
    tabs: readonly { id: Id; name: string; kind?: string | undefined }[];
    /** The one that shows. */
    now: Id;
    onChoose: (id: Id) => void;
  }
  /** The tabs above a map or a picture, which change what it shows. */
  const { label, tabs, now, onChoose }: Props = $props();
  /** The buttons need the scripts of the page. */
  let isReady = $state(false);
  onMount(() => (isReady = true));
</script>

<div role="group" aria-label={label}>
  {#each tabs as { id, name, kind } (id)}
    <button
      type="button"
      disabled={!isReady}
      aria-pressed={id === now}
      onclick={() => onChoose(id)}
    >
      {#if kind}<KindIcon id={kind} />{/if}
      {name}
    </button>
  {/each}
</div>

<style>
  div {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
    background: var(--ground-deep);
  }
  button {
    display: flex;
    /* Each line fills the width of the map. */
    flex: auto;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-height: 2.75rem;
    padding: 0 var(--space-3);
    border: 0;
    background: var(--panel);
    color: var(--ink-soft);
    font: var(--font-small);
    white-space: nowrap;
    cursor: pointer;
  }
  [aria-pressed="true"] {
    background: var(--panel-raised);
    color: var(--ink);
    font: var(--font-label);
  }
  button:hover {
    color: var(--beam);
  }
  button:focus-visible {
    outline-offset: -4px;
  }
  button :global(svg) {
    width: 1.25rem;
    height: 1.25rem;
  }
</style>
