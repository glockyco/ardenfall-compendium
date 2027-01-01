<script lang="ts">
  import type { StartLink } from "./start.server.ts";

  /** Leads a new player to the first hour of the game, in the same words wherever it stands. */
  const { start }: { start: StartLink } = $props();
</script>

<p>New to the game? <a href={start.href}>{start.name}</a></p>
