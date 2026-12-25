<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import type { Mark } from "./marks.ts";

  interface Props {
    /** The place that the panel is about, which needs no heading of its own. */
    within?: string | undefined;
    /** The marks in the order in which they come. */
    marks: Mark[];
    onselect: (mark: Mark) => void;
    /** The row under the mouse or with the focus. */
    onpoint: (mark: Mark | undefined) => void;
  }
  const { within, marks, onselect, onpoint }: Props = $props();

  /** So many rows are drawn at once. A reader who wants more asks for them. */
  const STEP = 80;
  let most = $state(STEP);

  /** One line for each row, however many spots it has, below the name of its place. */
  const rows = $derived([...Map.groupBy(marks, ({ row }) => row).values()]);
  const places = $derived([
    ...Map.groupBy(rows.slice(0, most), ([first]) => first!.row.where || first!.row.name),
  ]);
</script>

{#each places as [place, entries] (place)}
  {#if place !== within}<h3>{place}</h3>{/if}
  <ul>
    {#each entries as spots (spots[0]!.id)}
      {@const [mark] = spots as [Mark]}
      <li>
        <button
          type="button"
          onclick={() => onselect(mark)}
          onpointerenter={() => onpoint(mark)}
          onpointerleave={() => onpoint(undefined)}
          onfocus={() => onpoint(mark)}
          onblur={() => onpoint(undefined)}
        >
          <KindIcon id={mark.row.kind} unconfirmed={mark.row.unconfirmed !== undefined} />
          <span>
            <strong>{mark.row.name}</strong>{#if spots.length > 1}&nbsp;({spots.length}){/if}
            {#if mark.row.lines[0]}<small>{mark.row.lines[0]}</small>{/if}
          </span>
        </button>
      </li>
    {/each}
  </ul>
{/each}
{#if rows.length > most}
  <button type="button" class="more" onclick={() => (most += STEP * 2)}>
    {rows.length - most} more
  </button>
{/if}

<style>
  h3 {
    margin: var(--space-3) 0 0.125rem;
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  button {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    width: 100%;
    min-height: 2.75rem;
    padding: 0.125rem 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    line-height: 1.2;
    text-align: left;
    cursor: pointer;
  }
  button:hover {
    color: var(--beam);
  }
  small {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .more {
    margin-top: var(--space-2);
    color: var(--link);
    font-weight: 800;
  }
</style>
