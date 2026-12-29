<script lang="ts">
  import ListRow from "./ListRow.svelte";
  import type { Mark } from "./marks.ts";
  import Show from "./Show.svelte";

  interface Props {
    mark: Mark;
    /** How many marks the row stands for. */
    count?: number;
    /** For a row about a place in which there is something, with what is there. */
    about?: { name: string; line: string } | undefined;
    onSelect: () => void;
    /** The row has the mouse or the focus, or lost it. */
    onPoint?: ((isPointed: boolean) => void) | undefined;
  }
  /**
   * A mark in a list of the map. The name leads to its page and the mark to its spot, as in the lists beside a map. The
   * name of a place in which there is something moves the map there, because that is what the reader looks for.
   */
  const { mark, count = 1, about, onSelect, onPoint }: Props = $props();
  const { row } = $derived(mark);
  const name = $derived(about?.name ?? row.name);
  const line = $derived(about?.line ?? row.lines[0]);
</script>

{#snippet lead()}
  <Show kind={row.kind} {name} unconfirmed={row.unconfirmed !== undefined} onShow={onSelect} />
{/snippet}

<ListRow
  {name}
  href={about ? undefined : row.href}
  onPick={about ? onSelect : undefined}
  tags={!about && row.crime ? [{ text: row.crime, isCrime: true }] : []}
  many={count > 1 ? `${count}` : null}
  lines={line ? [[{ text: line }]] : []}
  look={about ? undefined : row.look}
  mark={lead}
  {onPoint}
/>
