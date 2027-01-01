<script lang="ts">
  import type { Snippet } from "svelte";
  import type { LoreLink, LoreStoryView } from "./lore.ts";
  import LoreRows from "./LoreRows.svelte";
  import LoreStory from "./LoreStory.svelte";
  import Part from "./Part.svelte";

  /** What a page tells about its own subject, and the questions about it. `children` stands below them. */
  const { notes, story = null, children }: { notes: readonly LoreLink[]; story?: LoreStoryView | null; children?: Snippet | undefined } = $props(); // prettier-ignore
</script>

{#snippet beside()}
  <Part title={notes.some(({ line }) => line) ? "More lore" : "Questions"} level="h3">
    <LoreRows {notes} />
  </Part>
{/snippet}

{#if notes.length > 0 || story || children}
  <Part id="lore" title="Lore">
    {#if story}<LoreStory {...story} children={notes.length > 0 ? beside : undefined} />
    {:else if notes.length > 0}<LoreRows {notes} />{/if}
    {@render children?.()}
  </Part>
{/if}
