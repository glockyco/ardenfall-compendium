<script lang="ts">
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import RowList from "./RowList.svelte";
  import type { Part as Rows } from "./rows.ts";

  interface Props {
    /** The address of the part on its page. */
    id: string;
    title: string;
    parts: readonly Rows[];
  }
  /** Long lists at the end of a page, each in a fold with the number of its rows. */
  const { id, title, parts }: Props = $props();
  /** A fold is as high as one or two rows, so those stand open together. The mark of each says what it is. */
  const few = $derived(parts.filter(({ rows }) => rows.length < 3).flatMap(({ rows }) => rows));
  const many = $derived(parts.filter(({ rows }) => rows.length >= 3));
</script>

<Part {id} {title}>
  {#if few.length > 0}<div class="flow" data-open><RowList rows={few} /></div>{/if}
  {#each many as part (part.id)}
    <More title={part.title}><RowList rows={part.rows} /></More>
  {/each}
</Part>
