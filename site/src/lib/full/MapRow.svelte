<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import { mapTie } from "./maptie.svelte.ts";
  import type { Mark } from "./marks.ts";
  import Pin from "./Pin.svelte";

  interface Props {
    /** The marks for which the row stands. The first one says what it is. */
    marks: readonly Mark[];
    /** Whether the row says how many they are. */
    isCounted?: boolean;
    /** For a row about a place in which there is something, with what is there. */
    about?: { name: string; line: string } | undefined;
  }
  /**
   * A row in a list of the map. The name leads to its page and the button to its spot, as in the lists beside a map. The
   * name of a place in which there is something moves the map there, because that is what the reader looks for.
   */
  const { marks, isCounted = false, about }: Props = $props();
  const tie = mapTie()!;
  const { row, id } = $derived(marks[0]!);
  const line = $derived(about?.line ?? row.lines[0]);
</script>

{#snippet lead()}
  {#if row.number}<Pin label={row.number} />
  {:else}<KindIcon id={row.kind} unconfirmed={row.unconfirmed !== undefined} />{/if}
{/snippet}

<ListRow
  name={about?.name ?? row.name}
  marks={marks.map((mark) => mark.id)}
  href={about ? undefined : row.href}
  onPick={about ? () => tie.show(id) : undefined}
  tags={!about && row.crime ? [{ text: row.crime, isCrime: true }] : []}
  many={isCounted && marks.length > 1 ? `${marks.length}` : null}
  lines={line ? [[{ text: line }]] : []}
  look={about ? undefined : row.look}
  mark={lead}
/>
