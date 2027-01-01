<script lang="ts">
  import ListRow from "./ListRow.svelte";
  import { type LoreLink, saidBy } from "./lore.ts";
  import { thumbOf } from "./photos.ts";
  import Rows from "./Rows.svelte";

  /** Questions with who answers them, and subjects with what they are. */
  const { notes }: { notes: readonly LoreLink[] } = $props();
</script>

<Rows>
  {#each notes as { title, href, line, faces, more } (href)}
    {@const who = saidBy({ faces, more })}
    <ListRow
      name={title}
      {href}
      look={thumbOf(faces[0]?.face) ?? ""}
      lines={line ? [[{ text: line }]] : who ? [[{ text: `What ${who}` }]] : []}
    />
  {/each}
</Rows>
