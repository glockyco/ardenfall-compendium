<script lang="ts">
  interface Step {
    name: string;
    range: string;
    isStart: boolean;
  }
  /** The steps of a standing on one line, from the worst to the best. */
  const { steps }: { steps: readonly Step[] } = $props();
</script>

<ol style:--steps={steps.length}>
  {#each steps as { name, range, isStart }, at (name)}
    <li class:start={isStart} style:--good="{(100 * at) / (steps.length - 1)}%">
      <b>{name}</b>
      <span>{range}</span>
      {#if isStart}<small>You start here</small>{/if}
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
    line-height: 1.25;
  }
  li {
    position: relative;
    padding: 1.625rem 0.5rem 0 0;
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
  .start {
    text-align: center;
  }
  b {
    display: block;
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  span,
  small {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  small {
    color: var(--ink);
    font-weight: 800;
  }
  @media (max-width: 62rem) {
    /* From top to bottom, with the line on the left. */
    ol {
      grid-template-columns: minmax(0, 1fr);
    }
    li {
      display: grid;
      grid-template-columns: 6.75rem minmax(0, 1fr) auto;
      align-items: baseline;
      padding: 0.3125rem 0 0.3125rem 2rem;
      text-align: left;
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
    .start {
      text-align: left;
    }
    .start::after {
      top: 50%;
      left: 0.6875rem;
    }
  }
</style>
