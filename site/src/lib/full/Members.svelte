<script lang="ts">
  import Cards from "./Cards.svelte";
  import type { Members } from "./factions.server.ts";
  import ListRow from "./ListRow.svelte";
  import Part from "./Part.svelte";
  import Rows from "./Rows.svelte";

  /** Everyone in a faction whom a player can meet. */
  const { members }: { members: Members } = $props();
</script>

{#if members.cards.length + members.others.length > 0}
  <Part id="members" title="Members">
    {#if members.cards.length > 0}<Cards items={members.cards} isSlim />{/if}
    {#if members.others.length > 0}
      <div>
        <Rows>
          {#each members.others as { name, lines }, at (at)}<ListRow {name} {lines} />{/each}
        </Rows>
      </div>
    {/if}
  </Part>
{/if}

<style>
  :global(ul) + div {
    margin-top: var(--space-4);
  }
</style>
