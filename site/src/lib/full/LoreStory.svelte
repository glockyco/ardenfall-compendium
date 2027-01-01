<script lang="ts">
  import type { Snippet } from "svelte";
  import ListRow from "./ListRow.svelte";
  import LorePost from "./LorePost.svelte";
  import type { LoreStoryView } from "./lore.ts";
  import LoreVoice from "./LoreVoice.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Rows from "./Rows.svelte";

  /** What a page tells about its own subject. `children` are the questions about it, which stand beside the text. */
  const { sections, books, children }: LoreStoryView & { children?: Snippet | undefined } =
    $props();
</script>

<div class="story">
  <div>
    {#each sections as { title, blocks } (title)}
      <Part {title} level="h3">
        <div class="blocks">
          {#each blocks as { text, said, post }, at (at)}
            {#if text}<p><Pieces pieces={text} /></p>{/if}
            {#if said}<ul><LoreVoice {...said} /></ul>{/if}
            {#if post}<LorePost {...post} />{/if}
          {/each}
        </div>
      </Part>
    {/each}
  </div>
  {#if books.length > 0 || children}
    <div>
      {#if books.length > 0}
        <Part title="Read more" level="h3">
          <Rows>
            {#each books as { name, href, look, line } (href)}
              <ListRow {name} {href} {look} lines={[[{ text: line }]]} />
            {/each}
          </Rows>
        </Part>
      {/if}
      {@render children?.()}
    </div>
  {/if}
</div>

<style>
  .story {
    --columns: 1;
    display: grid;
    gap: var(--space-5);
  }
  .blocks {
    display: grid;
    gap: var(--space-3);
  }
  p {
    margin: 0;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  @media (min-width: 62.01rem) {
    .story {
      grid-template-columns: repeat(12, minmax(0, 1fr));
    }
    .story > :first-child {
      grid-column: span 7;
    }
    .story > :last-child:not(:first-child) {
      grid-column: span 5;
    }
  }
</style>
