<script lang="ts">
  import type { Piece } from "./links.ts";
  import Pieces from "./Pieces.svelte";

  interface Step {
    name: string;
    range: string;
    /** What it does with every faction. */
    texts: readonly (readonly Piece[])[];
  }
  /** The steps of a reputation on one line, from the worst to the best. */
  const { steps, start }: { steps: readonly Step[]; start: string } = $props();
</script>

<ol style:--steps={steps.length}>
  {#each steps as { name, range, texts }, at (name)}
    <li class:start={name === start} style:--good="{(100 * at) / (steps.length - 1)}%">
      <b>{name}</b>
      <span>{range}</span>
      {#if texts.length > 0}
        <div>
          {#each texts as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
        </div>
      {/if}
    </li>
  {/each}
</ol>

<style>
  ol {
    display: grid;
    grid-template-columns: repeat(var(--steps), minmax(0, 1fr));
    margin: 0;
    padding: 0;
    list-style: none;
    line-height: 1.3;
  }
  li {
    position: relative;
    padding: var(--space-4) var(--space-3) 0 0;
  }
  /* The line runs through all of the steps. */
  li::before {
    content: "";
    position: absolute;
    inset: 0.375rem 0 auto;
    height: 0.625rem;
    background: color-mix(in oklab, var(--tone-plant) var(--good), var(--tone-creature));
  }
  li + li::before {
    border-left: 3px solid var(--ground);
  }
  /* The place of a new character is a sun on the line. */
  .start::after {
    content: "";
    position: absolute;
    top: 0.6875rem;
    left: 50%;
    width: 1.375rem;
    height: 1.375rem;
    border: 3px solid var(--ground);
    border-radius: 50%;
    background: var(--ink);
    translate: -50% -50%;
  }
  b {
    display: block;
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  span {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  div {
    margin-top: var(--space-2);
  }
  p + p {
    margin-top: var(--space-1);
  }
  @media (max-width: 62rem) {
    /* From top to bottom, with the line on the left. */
    ol {
      grid-template-columns: minmax(0, 1fr);
    }
    li {
      display: grid;
      grid-template: auto 1fr / 6.75rem minmax(0, 1fr);
      column-gap: var(--space-2);
      padding: var(--space-1) 0 var(--space-1) var(--space-4);
    }
    span {
      grid-column: 1;
    }
    div {
      grid-area: 1 / 2 / 3;
      margin-top: 0;
    }
    li::before {
      inset: 0 auto 0 0.375rem;
      width: 0.625rem;
      height: auto;
    }
    li + li::before {
      border-top: 3px solid var(--ground);
      border-left: 0;
    }
    .start::after {
      top: 50%;
      left: 0.6875rem;
    }
  }
</style>
