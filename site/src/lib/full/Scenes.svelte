<script lang="ts">
  import { onMount } from "svelte";
  import KindIcon from "./KindIcon.svelte";
  import type { Scene } from "./scenes.ts";

  interface Props {
    scenes: readonly Scene[];
    /** The address of the one that shows. */
    now: string | undefined;
    onChoose: (address: string | undefined) => void;
  }
  /** The maps between which a reader can go: the world, and each interior with something in it. */
  const { scenes, now, onChoose }: Props = $props();
  /** The buttons need the scripts of the page. */
  let isReady = $state(false);
  onMount(() => (isReady = true));
</script>

{#if scenes.length > 2}
  <!-- On a phone more than two maps would take several lines from the map. -->
  <label class="menu">
    <span>Map</span>
    <select
      disabled={!isReady}
      bind:value={() => now ?? "", (address) => onChoose(address || undefined)}
    >
      {#each scenes as { address, name, count } (address)}
        <option value={address ?? ""}>{name}{count > 0 ? ` (${count})` : ""}</option>
      {/each}
    </select>
  </label>
{/if}
<div class="scenes" class:many={scenes.length > 2} role="group" aria-label="Maps">
  {#each scenes as { address, name, count } (address)}
    <button
      type="button"
      disabled={!isReady}
      aria-pressed={address === now}
      onclick={() => onChoose(address)}
    >
      {#if address}<KindIcon id="interiors" />{/if}
      {name}
      {#if count > 0}<small>({count})</small>{/if}
    </button>
  {/each}
</div>

<style>
  .scenes {
    position: relative;
    display: flex;
    flex: none;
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
    font: inherit;
    font-size: var(--text-small);
    white-space: nowrap;
    cursor: pointer;
  }
  [aria-pressed="true"] {
    background: var(--panel-raised);
    color: var(--ink);
    font-weight: 800;
  }
  button:hover {
    color: var(--beam);
  }
  button:focus-visible {
    outline-offset: -4px;
  }
  small {
    font-size: inherit;
    font-weight: 400;
  }
  button :global(svg) {
    width: 1.25rem;
    height: 1.25rem;
  }
  .menu {
    display: none;
    align-items: center;
    gap: var(--space-3);
    margin-bottom: var(--space-1);
    color: var(--ink-soft);
  }
  select {
    flex: 1;
    min-width: 0;
    min-height: 2.75rem;
    padding: var(--space-0) var(--space-2);
    border: 1px solid var(--line-control);
    border-radius: 2px;
    background: var(--ground-deep);
    color: var(--ink);
    font: inherit;
  }
  @media (max-width: 40rem) {
    .menu {
      display: flex;
    }
    .many {
      display: none;
    }
  }
</style>
