<script lang="ts">
  import { onMount } from "svelte";
  import type { Secret } from "./links.ts";
  import Pieces from "./Pieces.svelte";

  /** What gives a quest away, within a sentence. It waits until a reader asks for it. */
  const { ask, pieces }: Secret = $props();
  let isOpen = $state(false);
  let ready = $state(false);
  onMount(() => (ready = true));
</script>

<span class="secret" class:open={isOpen}><Pieces {pieces} isRow /></span>
<button
  type="button"
  class="link opens"
  class:waiting={!ready}
  aria-expanded={isOpen}
  onclick={() => (isOpen = !isOpen)}
>
  {isOpen ? "Hide" : ask}
</button>

<style>
  /* As high as the line, with more room for a finger around it. */
  button {
    position: relative;
    min-height: 0;
  }
  button::after {
    margin: 0 var(--space-0) 0 var(--space-1);
  }
  button::before {
    content: "";
    position: absolute;
    inset: -0.5rem 0;
  }
  /* A press before the scripts run would be lost. */
  .waiting {
    visibility: hidden;
  }
  /* Without scripts nothing could show it, so it is in sight there. */
  @media (scripting: enabled) {
    :global(html:not(.scriptless)) .secret:not(.open) {
      display: none;
    }
  }
  @media (scripting: none) {
    button {
      display: none;
    }
  }
  :global(.scriptless) button {
    display: none;
  }
</style>
