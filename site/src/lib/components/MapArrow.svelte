<script lang="ts">
  import type { Edge } from "#lib/map/edge.ts";

  interface Props {
    /** The place that lies out of sight. */
    name: string;
    edge: Edge;
    /** Brings the place into sight. */
    onclick: () => void;
  }
  const { name, edge, onclick }: Props = $props();
</script>

<button
  type="button"
  style:left="{edge.x}px"
  style:top="{edge.y}px"
  aria-label="Show {name} on the map"
  {onclick}
>
  <svg viewBox="0 0 24 24" aria-hidden="true" style:rotate="{edge.turn}rad">
    <path d="M3 12h16M13 5l7 7-7 7" />
  </svg>
</button>

<style>
  button {
    position: absolute;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--beam);
    color: var(--ink-dark);
    translate: -50% -50%;
    cursor: pointer;
  }
  svg {
    width: 1.25rem;
    height: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
  }
</style>
