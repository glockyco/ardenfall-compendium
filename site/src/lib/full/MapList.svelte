<script lang="ts">
  import MapRow from "./MapRow.svelte";
  import { placeOf, sharedBy, type Mark } from "./marks.ts";
  import Rows from "./Rows.svelte";

  interface Props {
    /** The place that the panel is about, which needs no heading of its own. */
    within?: string | undefined;
    /** Whether each row stands for a place, because the reader has looked for one thing in all of them. */
    isByPlace?: boolean;
    /** The marks in the order in which they come. */
    marks: readonly Mark[];
    onselect: (mark: Mark) => void;
    /** The row under the mouse or with the focus. */
    onpoint: (mark: Mark | undefined) => void;
  }
  const { within, isByPlace = false, marks, onselect, onpoint }: Props = $props();

  /** So many rows are drawn at once. A reader who wants more asks for them. */
  const STEP = 80;
  let most = $state(STEP);
  /** So many ways to get something stand in the line of a place. */
  const WAYS = 3;

  const inOrder = $derived(
    isByPlace ? marks.toSorted((a, b) => (b.row.share ?? 0) - (a.row.share ?? 0)) : marks,
  );
  /** One row for each place or each thing, however many marks it has. The best place comes first. */
  const rows = $derived([...Map.groupBy(inOrder, (mark) => sharedBy(mark, isByPlace)).values()]);
  /** Everything that gives it in one place, the best first. */
  function waysIn(own: readonly Mark[]): string {
    // Hardly any luck says nothing beside what gives it each time.
    const isSure = own.some(({ row }) => row.share === 1);
    const some = isSure ? own.filter(({ row }) => (row.share ?? 1) >= 0.01) : own;
    const all = [...new Set(some.map(({ row }) => row.brief ?? row.lines[0] ?? ""))].filter(
      Boolean,
    );
    const rest = all.length - WAYS;
    const told = [...all.slice(0, WAYS), ...(rest > 0 ? [`${rest} more`] : [])];
    // Some are sentences, and no comma follows a full stop.
    return told.join(told.some((way) => way.endsWith(".")) ? " " : ", ");
  }
  const places = $derived([
    ...Map.groupBy(rows.slice(0, most), ([first]) => (isByPlace ? "" : placeOf(first!))),
  ]);
</script>

{#each places as [place, entries] (place)}
  {#if place && place !== within}<h3>{place}</h3>{/if}
  <Rows>
    {#each entries as own (own[0]!.id)}
      {@const [mark] = own as [Mark]}
      <MapRow
        {mark}
        count={isByPlace ? 1 : own.length}
        about={isByPlace ? { name: placeOf(mark), line: waysIn(own) } : undefined}
        onSelect={() => onselect(mark)}
        onPoint={(isPointed) => onpoint(isPointed ? mark : undefined)}
      />
    {/each}
  </Rows>
{/each}
{#if rows.length > most}
  <button type="button" class="more" onclick={() => (most += STEP * 2)}>
    {rows.length - most} more
  </button>
{/if}

<style>
  h3 {
    margin: var(--space-4) 0 var(--space-3);
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  .more {
    min-height: 2.75rem;
    margin-top: var(--space-2);
    padding: 0;
    border: 0;
    background: none;
    color: var(--link);
    font: inherit;
    font-weight: 800;
    cursor: pointer;
  }
  .more:hover {
    color: var(--beam);
  }
</style>
