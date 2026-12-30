<script lang="ts">
  import type { Snippet } from "svelte";
  import { NoGraphics } from "#lib/map/graphics.ts";

  /** Says why there is no map. `reason` is what stopped it, and the links lead on from here. */
  const { reason, children }: { reason: unknown; children?: Snippet | undefined } = $props();
</script>

<div class="no-map">
  <p>
    {reason instanceof NoGraphics
      ? "This map needs WebGL, which isn't available in your browser."
      : "The map didn't load."}
  </p>
  {#if children}<p>{@render children()}</p>{/if}
</div>

<style>
  .no-map {
    max-width: 30rem;
    padding: var(--space-3);
    background: var(--panel);
    clip-path: var(--chipped);
  }
  p + p {
    margin-top: var(--space-1);
    font: var(--font-small);
  }
</style>
