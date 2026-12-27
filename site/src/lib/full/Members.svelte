<script lang="ts">
  import Cards from "./Cards.svelte";
  import type { CardItem } from "./cards.ts";
  import Part from "./Part.svelte";

  /** Everyone in a faction whom a player can meet. */
  const { members }: { members: CardItem[] } = $props();
</script>

{#if members.length > 0}
  <Part id="members" title="Members"><Cards items={members} isSlim /></Part>
{/if}
