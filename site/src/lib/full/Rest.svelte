<script lang="ts">
  import Doubt from "./Doubt.svelte";
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import RowList from "./RowList.svelte";
  import type { Part as Rows } from "./rows.ts";

  interface Props {
    title: string;
    parts: readonly Rows[];
    /** The id of the row that the map shows. */
    chosen: string | undefined;
    onShow: ((id: string) => void) | undefined;
  }
  /** Long lists at the end of a page, each in a fold with the number of its rows. */
  const { title, parts, chosen, onShow }: Props = $props();
  const sure = ({ rows }: Rows) => rows.filter(({ unconfirmed }) => !unconfirmed);
  /** What nobody has confirmed has one reason for many rows. */
  const unsure = ({ rows }: Rows) =>
    Map.groupBy(
      rows.filter(({ unconfirmed }) => unconfirmed),
      ({ unconfirmed }) => unconfirmed!,
    );
</script>

<Part {title}>
  {#each parts as part (part.id)}
    <More title="{part.title} ({part.rows.length})">
      {#if sure(part).length > 0}<RowList rows={sure(part)} {chosen} {onShow} />{/if}
      {#each unsure(part) as [reason, rows] (reason)}
        <p><Doubt text={reason} /></p>
        <RowList {rows} {chosen} {onShow} />
      {/each}
    </More>
  {/each}
</Part>

<style>
  p {
    margin: var(--space-3) 0 var(--space-1);
  }
</style>
