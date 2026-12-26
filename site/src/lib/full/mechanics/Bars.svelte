<script lang="ts" module>
  import type { Piece } from "../links.ts";
  import type { Look } from "../photos.ts";

  export interface Bar {
    name: string;
    href?: string | undefined;
    look?: Look | undefined;
    /** One line below the name. */
    line?: readonly Piece[] | undefined;
    /** How far the bar reaches, from 0 to 1. */
    share: number;
    /** How much more of it is there without counting, such as what armor takes off a hit. */
    rest?: number;
    value: string;
    unit?: string | undefined;
    /** A bar with something else than what the others compare, such as the value of the thing itself. */
    isPlain?: boolean;
  }
</script>

<script lang="ts">
  import Icon from "../Icon.svelte";
  import Pieces from "../Pieces.svelte";

  /** Things side by side, each with a bar as long as its number. */
  const { bars }: { bars: readonly Bar[] } = $props();
</script>

<ul>
  {#each bars as { name, href, look, line, share, rest = 0, value, unit, isPlain = false } (name + (line?.[0]?.text ?? ""))}
    <li class:led={look !== undefined}>
      {#if look !== undefined}<div class="look"><Icon {look} size={40} /></div>{/if}
      <div class="text">
        <p class="name">
          {#if href}<a {href}>{name}</a>{:else}{name}{/if}
        </p>
        {#if line}<p class="line"><Pieces pieces={line} /></p>{/if}
      </div>
      <p class="value">
        {value}{#if unit}<small>&nbsp;{unit}</small>{/if}
      </p>
      <div class="track" aria-hidden="true">
        <i class:plain={isPlain} style:--share={Math.min(share, 1)}></i>
        {#if rest > 0}<i class="rest" style:--share={rest}></i>{/if}
      </div>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    gap: var(--space-3);
  }
  li {
    display: grid;
    grid-template: "text track value" auto / 21.5rem minmax(0, 1fr) 7.5rem;
    align-items: center;
    gap: 0 var(--space-4);
    min-height: 3.75rem;
  }
  .led {
    grid-template: "look text track value" auto / 3.75rem 17rem minmax(0, 1fr) 7.5rem;
    column-gap: var(--space-3);
  }
  .look {
    grid-area: look;
    display: grid;
    place-items: center;
  }
  .text {
    grid-area: text;
    line-height: 1.3;
  }
  .name {
    font-weight: 800;
  }
  a {
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
  }
  .line {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .value {
    grid-area: value;
    font-size: var(--title-4);
    font-weight: 800;
    text-align: right;
    white-space: nowrap;
  }
  small {
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
  }
  .track {
    grid-area: track;
    display: flex;
    height: 1.75rem;
    background: var(--panel);
    clip-path: var(--chipped);
  }
  i {
    width: calc(var(--share) * 100%);
    background: var(--bar);
    transition: width var(--calm) var(--ease);
  }
  .plain {
    background: var(--line-control);
  }
  /* What doesn't count is hatched. */
  .rest {
    background: repeating-linear-gradient(-45deg, var(--line-control) 0 2px, transparent 2px 8px);
  }
  @media (max-width: 62rem) {
    li {
      grid-template: "text value" auto "track track" auto / minmax(0, 1fr) auto;
      gap: var(--space-1) var(--space-2);
    }
    .led {
      grid-template: "look text value" auto "look track track" auto / 3.75rem minmax(0, 1fr) auto;
      column-gap: var(--space-2);
    }
    .track {
      height: 1.25rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    i {
      transition: none;
    }
  }
</style>
