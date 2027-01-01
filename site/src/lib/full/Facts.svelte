<script lang="ts">
  import { linesOf } from "#lib/lines.ts";
  import type { Fact } from "./facts.ts";
  import { listed, type Piece, unbroken } from "./links.ts";
  import Pieces from "./Pieces.svelte";

  interface Props {
    facts: readonly Fact[];
    /** Large and below each other, on both sides of a creature. */
    isColumn?: boolean;
    /** Across the page between two lines, where no figure stands beside them. */
    isWide?: boolean;
  }
  /**
   * Short facts: a soft label above a bold value. The columns share the whole width, so that no value breaks beside an
   * empty place. On a phone each fact has a line, or two share one when there are many.
   */
  const { facts, isColumn = false, isWide = false }: Props = $props();
  const kept = (value: string | readonly Piece[]): Piece[] =>
    (typeof value === "string" ? [{ text: value }] : value).map((piece) => ({
      ...piece,
      text: unbroken(piece.text),
    }));
  const desk = $derived(linesOf(facts.length, isWide ? 6 : 4).across);
  const tablet = $derived(linesOf(facts.length, isWide ? 3 : 4).across);
</script>

<dl
  class:column={isColumn}
  class:wide={isWide}
  class:many={facts.length > 3}
  style:--desk={desk}
  style:--tablet={tablet}
>
  {#each facts as { label, href, value, isList, note, isNone, isLack } (label)}
    <div class:none={isNone} class:lack={isLack}>
      <dt>
        {#if href}<a {href}>{label}</a>{:else}{label}{/if}
      </dt>
      {#if isList && typeof value !== "string"}
        {#each listed(kept(value)) as thing, index (index)}<dd><Pieces pieces={thing} /></dd>{/each}
      {:else}
        <dd>
          <Pieces pieces={kept(value)} />
          {#if note}<small>
              {#if typeof note === "string"}{note}{:else}<Pieces pieces={note} />{/if}
            </small>{/if}
        </dd>
      {/if}
    </div>
  {/each}
</dl>

<style>
  dl {
    --across: var(--desk);
    display: grid;
    grid-template-columns: repeat(var(--across), minmax(0, 1fr));
    gap: var(--space-3) var(--space-5);
    margin: var(--space-3) 0 0;
  }
  .wide {
    margin: 0;
    padding: var(--space-3) 0;
    border-block: 1px solid var(--line);
  }
  :global(.opening) + .wide {
    margin-top: var(--space-4);
  }
  .column {
    grid-template-columns: minmax(0, 1fr);
    align-content: end;
  }
  /* Beside a large figure, a value has to hold its own. */
  .column dd {
    font: var(--font-group);
  }
  dt {
    color: var(--ink-soft);
    font: var(--font-small);
  }
  dd {
    margin: 0;
    font: var(--font-name);
    text-wrap: balance;
  }
  dd + dd {
    margin-top: var(--space-1);
  }
  small {
    display: block;
    margin-top: 0.15rem;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .lack small {
    color: var(--accent);
  }
  @media (max-width: 62rem) {
    dl {
      --across: var(--tablet);
    }
  }
  /* Beside a map, a line of four leaves too little room for a long word such as "Administrative". */
  @container (max-width: 40rem) {
    .wide {
      --across: var(--tablet);
    }
  }
  @media (max-width: 40rem) {
    dl:not(.column) {
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
      padding: 0;
      border-block: 1px solid var(--line);
    }
    dl:not(.column) > div {
      display: grid;
      grid-template-columns: 8rem minmax(0, 1fr);
      align-items: baseline;
      padding: var(--space-2) 0;
    }
    dl:not(.column) dd {
      grid-column: 2;
    }
    dl:not(.column) > div + div {
      border-top: 1px solid var(--line);
    }
    dl.many:not(.column) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-2) var(--space-4);
      padding: var(--space-2) 0;
    }
    dl.many:not(.column) > div {
      display: block;
      padding: 0;
      border: 0;
    }
  }
</style>
