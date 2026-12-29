<script lang="ts">
  interface Props {
    map: { zoomIn(): void; zoomOut(): void; reset(): void };
    limits: { canZoomIn: boolean; canZoomOut: boolean };
    /** What the last button says. */
    whole: string;
    /** Whether to say how the map moves, because a finger has tried in vain. */
    hint?: boolean;
    /** The buttons, so that names on the map can keep clear of them. */
    element?: HTMLElement | undefined;
  }
  let { map, limits, whole, hint = false, element = $bindable() }: Props = $props();
</script>

<div class="controls" bind:this={element}>
  <button
    type="button"
    aria-label="Zoom in"
    disabled={!limits.canZoomIn}
    onclick={() => map.zoomIn()}
  >
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
  </button>
  <button
    type="button"
    aria-label="Zoom out"
    disabled={!limits.canZoomOut}
    onclick={() => map.zoomOut()}
  >
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg>
  </button>
  <button type="button" aria-label={whole} title={whole} onclick={() => map.reset()}>
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M2.500 10.500 10 3.500l7.500 7M5 9v7.500h10V9" />
    </svg>
  </button>
</div>
{#if hint}<p class="hint" aria-hidden="true">Use two fingers to move the map</p>{/if}

<style>
  .controls {
    position: absolute;
    top: 1rem;
    right: 1rem;
    z-index: 1;
    display: grid;
    gap: 2px;
  }
  button {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    background: var(--panel-raised);
    clip-path: polygon(2px 3px, 100% 0, calc(100% - 2px) calc(100% - 2px), 0 100%);
    color: var(--ink);
    cursor: pointer;
    transition:
      background var(--quick),
      color var(--quick);
  }
  button:hover:not(:disabled) {
    background: var(--beam);
    color: var(--ink-dark);
  }
  button:disabled {
    background: var(--panel);
    color: var(--line-control);
    cursor: default;
  }
  button:focus-visible {
    outline-offset: -4px;
  }
  svg {
    width: 1.25rem;
    height: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
  }
  .hint {
    position: absolute;
    inset: auto 0 1.25rem;
    z-index: 1;
    width: fit-content;
    max-width: calc(100% - 2rem);
    margin: auto;
    padding: var(--space-1) var(--space-3) var(--space-2);
    background: var(--ground-deep);
    clip-path: var(--chipped);
    pointer-events: none;
  }
</style>
