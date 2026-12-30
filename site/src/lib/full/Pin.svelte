<script lang="ts">
  /** The number of a step as it stands on the map, such as `3a`, for the lists and the panel of the large map. */
  const { label }: { label: string } = $props();
</script>

<span>{label}</span>

<style>
  span {
    display: grid;
    place-items: center;
    min-width: 1.75rem;
    height: 1.75rem;
    padding: 0 var(--space-1);
    border-radius: 1rem;
    background: var(--ink);
    color: var(--ink-dark);
    font:
      800 1rem/1 "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
</style>
