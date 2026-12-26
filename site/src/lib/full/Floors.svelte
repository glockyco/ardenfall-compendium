<script lang="ts">
  import { floorNames } from "./scenes.ts";

  interface Props {
    count: number;
    /** The one that shows, from the highest. */
    floor: number;
    onChoose: (floor: number) => void;
    element?: HTMLElement | undefined;
  }
  let { count, floor, onChoose, element = $bindable() }: Props = $props();
</script>

<!-- In a line at the lower edge, because a map beside a short list is too low for a column. -->
<div class="floors" role="group" aria-label="Floors" bind:this={element}>
  {#each floorNames(count) as name, at (name)}
    <button type="button" aria-pressed={floor === at} onclick={() => onChoose(at)}>
      {name}
    </button>
  {/each}
</div>

<style>
  .floors {
    position: absolute;
    bottom: 0;
    left: 0;
    z-index: 1;
    display: flex;
    gap: 2px;
  }
  button {
    min-height: 2.75rem;
    padding: 0 0.75rem;
    border: 0;
    background: var(--ground-deep);
    color: var(--ink-soft);
    font: inherit;
    font-size: var(--text-small);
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
</style>
