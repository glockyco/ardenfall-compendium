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
  let list = $state<HTMLElement>();
  /** The one that shows stays in sight when there are more than fit. */
  $effect(() => {
    const at = scenes.findIndex(({ address }) => address === now);
    const button = list?.children[at] as HTMLElement | undefined;
    if (!list || !button) return;
    const [from, to] = [button.offsetLeft, button.offsetLeft + button.offsetWidth];
    if (from < list.scrollLeft) list.scrollLeft = from - 24;
    else if (to > list.scrollLeft + list.clientWidth) list.scrollLeft = to - list.clientWidth + 24;
  });
  /** The buttons need the scripts of the page. */
  let isReady = $state(false);
  onMount(() => (isReady = true));
</script>

<div class="scenes" role="group" aria-label="Maps" bind:this={list}>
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
    gap: 2px;
    overflow-x: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--line) transparent;
    background: var(--ground-deep);
  }
  button {
    display: flex;
    flex: none;
    align-items: center;
    gap: 0.375rem;
    min-height: 2.75rem;
    padding: 0 0.875rem;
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
</style>
