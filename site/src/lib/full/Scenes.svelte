<script lang="ts">
  import { onMount } from "svelte";
  import type { Scene } from "./scenes.ts";
  import Tabs from "./Tabs.svelte";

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
      {#each scenes as { address, name } (address)}
        <option value={address ?? ""}>{name}</option>
      {/each}
    </select>
  </label>
{/if}
<div class="scenes" class:many={scenes.length > 2}>
  <Tabs
    label="Maps"
    tabs={scenes.map(({ address, name }) => ({ id: address, name, kind: address && "interiors" }))}
    {now}
    {onChoose}
  />
</div>

<style>
  .scenes {
    flex: none;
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
