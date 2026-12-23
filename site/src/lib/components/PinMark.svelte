<script lang="ts">
  import type { Tone } from "#lib/map/pins.ts";

  const { label, tone, large = false }: { label: string; tone: Tone; large?: boolean } = $props();
</script>

<span class:large style:--tone="var(--tone-{tone})">{label}</span>

<style>
  span {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--pin-size, 1.625rem);
    height: var(--pin-size, 1.625rem);
    border-radius: 50%;
    background: var(--tone);
    color: var(--ink-dark);
    font-size: 1rem;
    font-weight: 800;
    line-height: 1;
  }
  .large {
    width: 2rem;
    height: 2rem;
    font-size: 1.125rem;
  }
</style>
