<script lang="ts" module>
  import type { Measure } from "./effects.ts";
  /** One of several things that differ in a few numbers. */
  export interface ComparedRow {
    id: string;
    name: string;
    /** What the column shows, where the page says the rest of the name already. */
    short: string;
    href: string;
    /** What sets it apart in words. */
    texts: readonly { label: string | null; text: string }[];
    /** In the order of the columns, which all rows share. */
    numbers: readonly Measure[];
  }
</script>

<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    list: readonly ComparedRow[];
    /** What the names are. */
    title: string;
    chosen: string | undefined;
    /** For names that change what the page shows instead of leading elsewhere. */
    onPick?: ((href: string) => void) | undefined;
    /** Where to get one of them. */
    from: Snippet<[id: string]>;
  }
  const { list, title, chosen, onPick, from }: Props = $props();
</script>

<!-- One row for each, so that a reader compares them from top to bottom. -->
<table>
  <thead>
    <tr>
      <th scope="col">{title}</th>
      {#each list[0]!.numbers as { label } (label)}
        <th scope="col" class:long={label.length > 16}>{label}</th>
      {/each}
      <th scope="col" class="from">Where to get it</th>
    </tr>
  </thead>
  <tbody>
    {#each list as { id, name, short, href, texts, numbers } (id)}
      <tr {id} class:chosen={id === chosen}>
        <th scope="row">
          <a
            {href}
            aria-label={name}
            aria-current={onPick && id === chosen ? "true" : undefined}
            onclick={onPick &&
              ((event) => {
                event.preventDefault();
                onPick(href);
              })}
          >
            {short}
          </a>
          {#each texts as { label, text } (label + text)}
            <p>
              {#if label}<b>{label}:</b>{/if}
              {text}
            </p>
          {/each}
        </th>
        {#each numbers as { label, value } (label)}
          <td class="number" class:range={/^\S+ to \S+(?: s)?$/.test(value)}>
            <span class="label">{label}</span>
            {value}
          </td>
        {/each}
        <td class="from">{@render from(id)}</td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    line-height: 1.3;
    text-align: left;
  }
  th,
  td {
    padding: 0.625rem var(--space-3) 0.625rem 0;
    vertical-align: top;
  }
  :is(th, td):last-child {
    padding-right: 0;
  }
  thead th {
    padding-top: 0;
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
    vertical-align: bottom;
  }
  tbody tr {
    border-top: 1px solid var(--line);
  }
  tbody th,
  .number {
    font-weight: 800;
  }
  .range {
    white-space: nowrap;
  }
  .from {
    width: var(--from, 38%);
  }
  /* "Frost damage over time" needs two lines, not four. */
  .long {
    min-width: 6.5rem;
  }
  p {
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
  }
  /* The area of the chosen one reaches beyond what it holds, as that of a row does. */
  .chosen {
    background: var(--lit);
    box-shadow:
      -0.75rem 0 var(--lit),
      0.75rem 0 var(--lit);
  }
  .label {
    display: none;
  }
  /* A narrow list has no room for columns: the numbers stand in one line below the name. */
  @container (max-width: 34rem) {
    table,
    tbody {
      display: block;
    }
    thead {
      display: none;
    }
    tr {
      display: flex;
      flex-wrap: wrap;
      column-gap: var(--space-3);
      padding: 0.75rem 0;
    }
    tbody :is(th, td) {
      width: auto;
      padding: 0;
    }
    tbody th {
      flex: 0 0 100%;
    }
    tbody .from {
      flex: 1 0 var(--beside, 100%);
      margin-top: var(--below, 0.5rem);
    }
    .label {
      display: inline;
      color: var(--ink-soft);
      font-weight: 400;
    }
  }
</style>
