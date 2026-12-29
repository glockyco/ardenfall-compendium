<script lang="ts">
  import { onMount, tick } from "svelte";
  import KindIcon from "./KindIcon.svelte";
  import type { Kind } from "./marks.ts";

  interface Props {
    /** The kinds that have a mark here. */
    kinds: readonly Kind[];
    shown: readonly string[];
    /** Whether the reader has chosen them. Else the map shows them by itself, and a press chooses the first one. */
    isChosen: boolean;
    /** How many unconfirmed marks the shown kinds have. */
    doubts: number;
    /** Whether they show. */
    unsure: boolean;
    onToggle: (id: string) => void;
    onDoubt: () => void;
    /** The reader has opened or closed the second row, which the map has to leave free. */
    onWhole: () => void;
  }
  const { kinds, shown, isChosen, doubts, unsure, onToggle, onDoubt, onWhole }: Props = $props();

  /** Whether a screen with too little room shows the kinds that few readers ask for. */
  let isWhole = $state(false);
  /** Before the scripts run, the buttons keep their room and stay out of sight, because they do nothing yet. */
  let ready = $state(false);
  onMount(() => (ready = true));
  async function unfold() {
    isWhole = !isWhole;
    await tick();
    onWhole();
  }
  const isRare = ({ id, first }: Kind) => !first && !shown.includes(id);
</script>

<!-- One row, so that it takes as little of the map as it can. More kinds go on below it, and a phone moves them with a finger. -->
<div class="kinds" class:whole={isWhole} class:ready role="group" aria-label="Shown on the map">
  {#each kinds as kind (kind.id)}
    <button
      type="button"
      class:rare={isRare(kind)}
      class:off={!shown.includes(kind.id)}
      aria-pressed={isChosen && shown.includes(kind.id)}
      onclick={() => onToggle(kind.id)}
    >
      <KindIcon id={kind.id} />{kind.title}
    </button>
  {/each}
  {#if kinds.some(isRare)}
    <button type="button" class="rest" aria-expanded={isWhole} onclick={unfold}>
      {isWhole ? "Less" : "More"}
    </button>
  {/if}
  {#if doubts > 0}
    <button type="button" aria-pressed={unsure} onclick={onDoubt}>
      <span class="question" aria-hidden="true">?</span>{doubts} unconfirmed
    </button>
  {/if}
</div>

<style>
  .kinds {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    min-width: 0;
  }
  .kinds:not(.ready) {
    visibility: hidden;
  }
  button {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    height: 2.75rem;
    padding: 0 var(--space-3) 0 var(--space-2);
    border: 0;
    background: var(--ground-deep);
    clip-path: var(--chipped);
    color: var(--ink-soft);
    font: inherit;
    font-size: var(--text-small);
    white-space: nowrap;
    cursor: pointer;
    transition:
      background var(--quick),
      color var(--quick);
  }
  [aria-pressed="true"] {
    background: var(--panel-raised);
    color: var(--ink);
    font-weight: 800;
  }
  .off :global(svg) {
    opacity: 0.45;
  }
  button:hover {
    color: var(--beam);
  }
  button:focus-visible {
    outline-offset: -4px;
  }
  /* The colour, weight and arrow of the other folds. */
  .rest {
    display: none;
    gap: var(--space-2);
    padding-left: var(--space-3);
    color: var(--link);
    font-weight: 800;
  }
  .rest::after {
    content: "";
    width: 0.6rem;
    height: 0.6rem;
    border: solid currentColor;
    border-width: 0 2.5px 2.5px 0;
    rotate: 45deg;
    translate: 0 -0.15rem;
  }
  .rest[aria-expanded="true"]::after {
    rotate: 225deg;
    translate: 0 0.15rem;
  }
  .question {
    display: grid;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    border: 2px dashed currentColor;
    border-radius: 50%;
    font-weight: 800;
    line-height: 1;
  }
  @media (min-width: 60.01rem) and (max-width: 123rem) {
    .rest {
      display: flex;
    }
    .kinds:not(.whole) .rare {
      display: none;
    }
  }
  @media (max-width: 60rem) {
    .kinds {
      flex-wrap: nowrap;
      padding: 0 var(--edge);
      overflow-x: auto;
      scrollbar-width: none;
    }
  }
</style>
