<script lang="ts">
  import Doubt from "./Doubt.svelte";
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import RowList from "./RowList.svelte";
  import type { Part as Rows } from "./rows.ts";

  interface Props {
    /** The address of the part on its page. */
    id: string;
    title: string;
    parts: readonly Rows[];
    /** The id of the row that the map shows. */
    chosen: string | undefined;
    onShow: ((id: string) => void) | undefined;
  }
  /** Long lists at the end of a page, each in a fold with the number of its rows. */
  const { id, title, parts, chosen, onShow }: Props = $props();
  /** A fold is as high as one or two rows, so those stand open together. The mark of each says what it is. */
  const few = $derived(parts.filter(({ rows }) => rows.length < 3).flatMap(({ rows }) => rows));
  const many = $derived(parts.filter(({ rows }) => rows.length >= 3));
  const sure = (rows: Rows["rows"]) => rows.filter(({ unconfirmed }) => !unconfirmed);
  /** What nobody has confirmed has one reason for many rows. */
  const unsure = (rows: Rows["rows"]) =>
    Map.groupBy(
      rows.filter(({ unconfirmed }) => unconfirmed),
      ({ unconfirmed }) => unconfirmed!,
    );
</script>

{#snippet list(all: Rows["rows"])}
  {#if sure(all).length > 0}<RowList rows={sure(all)} {chosen} {onShow} />{/if}
  {#each unsure(all) as [reason, rows] (reason)}
    <p><Doubt text={reason} /></p>
    <RowList {rows} {chosen} {onShow} />
  {/each}
{/snippet}

<Part {id} {title}>
  {#if few.length > 0}<div data-open>{@render list(few)}</div>{/if}
  {#each many as part (part.id)}
    <More title="{part.title} ({part.rows.length})">{@render list(part.rows)}</More>
  {/each}
</Part>

<style>
  p {
    margin: var(--space-3) 0 var(--space-1);
  }
</style>
