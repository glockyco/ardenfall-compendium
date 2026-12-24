<script lang="ts" module>
  import type { Piece } from "./links.ts";
  export interface Fact {
    label: string;
    value: string | readonly Piece[];
    note?: string | undefined;
    /** The answer is that there is nothing, which is said quietly. */
    isNone?: boolean;
  }
</script>

<script lang="ts">
  import Pieces from "./Pieces.svelte";

  interface Props {
    facts: readonly Fact[];
    /** Below each other, beside a figure. */
    isColumn?: boolean;
    /** In columns of one width, for many of them. */
    isGrid?: boolean;
  }
  /** Short facts side by side. */
  const { facts, isColumn = false, isGrid = false }: Props = $props();
</script>

<dl class:column={isColumn} class:grid={isGrid}>
  {#each facts as { label, value, note, isNone } (label)}
    <div class:none={isNone}>
      <dt>{label}</dt>
      <dd>
        {#if typeof value === "string"}{value}{:else}<Pieces pieces={value} />{/if}
        {#if note}<small>{note}</small>{/if}
      </dd>
    </div>
  {/each}
</dl>

<style>
  dl {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: var(--space-3) 0 0;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(8.75rem, 1fr));
    gap: var(--space-3) var(--space-3);
  }
  .column {
    display: grid;
    align-content: end;
    gap: var(--space-3);
  }
  dt {
    color: var(--ink-soft);
    font-size: var(--text-small);
    line-height: 1.3;
  }
  dd {
    margin: 0;
    font-weight: 800;
    line-height: 1.25;
  }
  /* Beside a figure the numbers are what a reader looks for. */
  .column dd {
    font: 700 clamp(1.5rem, 1.3rem + 0.7vw, 1.75rem) / 1.1 var(--display);
  }
  .column .none dd {
    font-size: clamp(1.1875rem, 1.05rem + 0.5vw, 1.375rem);
  }
  .none dd {
    color: var(--ink-soft);
  }
  small {
    display: block;
    margin-top: 0.15rem;
    color: var(--ink-soft);
    font:
      400 var(--text-small) / 1.3 "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
</style>
