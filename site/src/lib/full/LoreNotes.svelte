<script lang="ts">
  import type { Snippet } from "svelte";
  import ListRow from "./ListRow.svelte";
  import { type LoreLink, type LoreStoryView, saidBy } from "./lore.ts";
  import LoreStory from "./LoreStory.svelte";
  import Part from "./Part.svelte";
  import { thumbOf } from "./photos.ts";
  import Rows from "./Rows.svelte";

  /** What a page tells about its own subject, and the questions about it. `children` stands below them. */
  const { notes, story = null, children }: { notes: readonly LoreLink[]; story?: LoreStoryView | null; children?: Snippet | undefined } = $props(); // prettier-ignore
</script>

{#snippet questions()}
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
{/snippet}
{#snippet beside()}
  <Part title="Questions" level="h3">{@render questions()}</Part>
{/snippet}

{#if notes.length > 0 || story || children}
  <Part id="lore" title="Lore">
    {#if story}<LoreStory {...story} children={notes.length > 0 ? beside : undefined} />
    {:else if notes.length > 0}{@render questions()}{/if}
    {@render children?.()}
  </Part>
{/if}
