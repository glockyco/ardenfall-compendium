<script lang="ts">
  import type { Tone } from "#lib/map/pins.ts";

  /** The number or letter of a place, the same on the map and beside the text. */
  const { label, tone, large = false }: { label: string; tone: Tone; large?: boolean } = $props();
</script>

<span class:large style:--tone="var(--tone-{tone})">{label}</span>

<style>
  span {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--pin-size, 1.75rem);
    height: var(--pin-size, 1.75rem);
    border-radius: 50%;
    background: var(--tone);
    color: var(--ink-dark);
    font-size: 1.0625rem;
    font-weight: 800;
    line-height: 1;
  }
  .large {
    width: 3rem;
    height: 3rem;
    font-size: 1.75rem;
  }
</style>
