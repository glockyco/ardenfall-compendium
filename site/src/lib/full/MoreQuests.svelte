<script lang="ts">
  import { atPlace } from "./words.ts";
  import ListRow from "./ListRow.svelte";
  import Part from "./Part.svelte";
  import type { QuestNeighbours } from "./questlist.server.ts";
  import Rows from "./Rows.svelte";

  /** Where a reader goes on after a quest: the others that start in the same region. */
  const { near }: { near: QuestNeighbours } = $props();
</script>

<Part id="more-quests" title="More quests {atPlace(near.region)}" href={near.href}>
  <Rows>
    {#each near.quests as { name, href, look, from } (href)}
      <ListRow {name} {href} look={look ?? ""} lines={from ? [[{ text: from }]] : []} />
    {/each}
  </Rows>
</Part>
