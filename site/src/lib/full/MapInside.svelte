<script lang="ts">
  interface Props {
    name: string;
    address: string;
    onLeave: () => void;
  }
  /** The name of the interior that the map shows, and the way back to the world. */
  const { name, address, onLeave }: Props = $props();
</script>

<div class="inside">
  <button type="button" onclick={onLeave}>
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4l-6 6 6 6" /></svg>
    World map
  </button>
  <h2><a href="/places/{address}">{name}</a></h2>
</div>

<style>
  .inside {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    margin-top: 0.5rem;
    background: var(--panel);
  }
  button {
    display: flex;
    flex: none;
    align-items: center;
    align-self: stretch;
    gap: 0.25rem;
    padding: 0 0.75rem 0 0.375rem;
    border: 0;
    background: var(--panel-raised);
    color: var(--ink);
    font: inherit;
    font-size: var(--text-small);
    white-space: nowrap;
    cursor: pointer;
  }
  button:hover {
    color: var(--beam);
  }
  button:focus-visible {
    outline-offset: -4px;
  }
  h2 {
    margin: 0;
    padding: 0.125rem 0.75rem 0.25rem;
    font: 700 1.25rem/1.1 var(--display);
  }
  svg {
    width: 1.25rem;
    height: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
  }
</style>
