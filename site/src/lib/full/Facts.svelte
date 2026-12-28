<script lang="ts">
  import type { Fact } from "./facts.ts";
  import { listed } from "./links.ts";
  import Pieces from "./Pieces.svelte";

  interface Props {
    facts: readonly Fact[];
    /** Large and below each other, on both sides of a creature. */
    isColumn?: boolean;
    /** Across the page between two lines, where no figure stands beside them. */
    isWide?: boolean;
  }
  /** Short facts: a soft label above a bold value, in columns of one width. On a phone each has a line, or two share one when there are many. */
  const { facts, isColumn = false, isWide = false }: Props = $props();
</script>

<dl
  class:column={isColumn}
  class:wide={isWide}
  class:few={isWide && facts.length < 4}
  class:many={facts.length > 3}
  class:pair={facts.length === 2}
  class:lone={facts.length === 1}
>
  {#each facts as { label, href, value, isList, note, isNone, isLack } (label)}
    <div class:none={isNone} class:lack={isLack}>
      <dt>
        {#if href}<a {href}>{label}</a>{:else}{label}{/if}
      </dt>
      {#if isList && typeof value !== "string"}
        {#each listed(value) as thing, index (index)}<dd><Pieces pieces={thing} /></dd>{/each}
      {:else}
        <dd>
          <Pieces pieces={typeof value === "string" ? [{ text: value }] : value} />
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
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-3) var(--space-5);
    margin: var(--space-3) 0 0;
  }
  .wide {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    margin: 0;
    padding: var(--space-3) 0;
    border-block: 1px solid var(--line);
  }
  :global(.opening) + .wide {
    margin-top: var(--space-4);
  }
  .few {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .lone,
  .lone.wide {
    grid-template-columns: minmax(0, 1fr);
  }
  @media (min-width: 40.01rem) {
    .pair.wide {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .column {
    grid-template-columns: minmax(0, 1fr);
    align-content: end;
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
    text-wrap: balance;
  }
  dd + dd {
    margin-top: var(--space-1);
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
  .lack small {
    color: var(--accent);
  }
  /* Beside a creature the numbers are what a reader looks for. */
  .column dd {
    font: 700 clamp(1.5rem, 1.3rem + 0.7vw, 1.75rem) / 1.1 var(--display);
  }
  .column .none dd {
    font-size: clamp(1.1875rem, 1.05rem + 0.5vw, 1.375rem);
  }
  @media (max-width: 62rem) {
    .wide {
      grid-template-columns: repeat(3, minmax(0, 1fr));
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
