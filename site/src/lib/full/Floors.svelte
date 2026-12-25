<script lang="ts">
  interface Props {
    count: number;
    /** The one that shows, from the highest. */
    floor: number;
    onChoose: (floor: number) => void;
    element?: HTMLElement | undefined;
  }
  let { count, floor, onChoose, element = $bindable() }: Props = $props();
</script>

<!-- They stand below the buttons of the map, on every map of an interior. -->
<div class="floors" role="group" aria-label="Floors" bind:this={element}>
  {#each { length: count }, at (at)}
    <button type="button" aria-pressed={floor === at} onclick={() => onChoose(at)}>
      Floor {count - at}
    </button>
  {/each}
</div>

<style>
  .floors {
    position: absolute;
    top: calc(1rem + 3 * (2.75rem + 2px) + 0.5rem);
    right: 1rem;
    z-index: 1;
    display: grid;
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
