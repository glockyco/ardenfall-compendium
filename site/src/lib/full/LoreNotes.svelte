<script lang="ts">
  import type { Snippet } from "svelte";
  import ListRow from "./ListRow.svelte";
  import { type LoreLink, saidBy } from "./lore.ts";
  import Part from "./Part.svelte";
  import { thumbOf } from "./photos.ts";
  import Rows from "./Rows.svelte";

  /** The questions about what a page is about. `children` stands below them. */
  const { notes, children }: { notes: readonly LoreLink[]; children?: Snippet | undefined } =
    $props();
</script>

{#if notes.length > 0 || children}
  <Part id="lore" title="Lore">
    {#if notes.length > 0}
      <Rows>
        {#each notes as { title, href, faces, more } (href)}
          {@const who = saidBy({ faces, more })}
          <ListRow
            name={title}
            {href}
            look={thumbOf(faces[0]?.face) ?? ""}
            lines={who ? [[{ text: `What ${who}` }]] : []}
          />
        {/each}
      </Rows>
    {/if}
    {@render children?.()}
  </Part>
{/if}
