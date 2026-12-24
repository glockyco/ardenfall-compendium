<script lang="ts">
  interface Props {
    map: { zoomIn(): void; zoomOut(): void; reset(): void };
    limits: { canZoomIn: boolean; canZoomOut: boolean };
    /** What the last button says. */
    whole: string;
    /**
     * Whether to say how the map moves, because the reader has tried in vain. Null where a wheel and a
     * finger move it, so that there is nothing to say.
     */
    hint: boolean | null;
    /** The buttons, so that names on the map can keep clear of them. */
    element?: HTMLElement | undefined;
    /** The hint while it shows, for the same reason. */
    said?: HTMLElement | undefined;
  }
  let { map, limits, whole, hint, element = $bindable(), said = $bindable() }: Props = $props();

  // Whoever zooms with the buttons learns the quicker way, once.
  let taught = false;
  let teaching = $state(false);
  let line = $state<HTMLElement>();
  $effect(() => {
    said = hint || teaching ? line : undefined;
  });
  function teach() {
    if (taught || hint === null) return;
    taught = teaching = true;
    setTimeout(() => (teaching = false), 3200);
  }
</script>

<div class="controls" bind:this={element}>
  <button
    type="button"
    aria-label="Zoom in"
    disabled={!limits.canZoomIn}
    onclick={() => {
      map.zoomIn();
      teach();
    }}
  >
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
  </button>
  <button
    type="button"
    aria-label="Zoom out"
    disabled={!limits.canZoomOut}
    onclick={() => {
      map.zoomOut();
      teach();
    }}
  >
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg>
  </button>
  <button type="button" aria-label={whole} onclick={() => map.reset()}>
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 8V4h4M12 4h4v4M16 12v4h-4M8 16H4v-4" />
    </svg>
  </button>
</div>
{#if hint !== null}
  <p class="hint" bind:this={line} class:shown={hint || teaching} aria-hidden="true">
    <span class="mouse">Hold Ctrl or Cmd and scroll to zoom</span>
    <span class="touch">Use two fingers to move the map</span>
  </p>
{/if}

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
    padding: 0.45rem 1.1rem 0.5rem;
    background: var(--ground-deep);
    clip-path: var(--chipped);
    opacity: 0;
    transition: opacity var(--calm);
    pointer-events: none;
  }
  .shown {
    opacity: 1;
  }
  .touch {
    display: none;
  }
  @media (pointer: coarse) {
    .mouse {
      display: none;
    }
    .touch {
      display: inline;
    }
  }
</style>
