<script lang="ts">
  import Icon from "./Icon.svelte";
  import ListRow from "./ListRow.svelte";
  import type { Mark } from "./marks.ts";
  import Show from "./Show.svelte";

  interface Props {
    mark: Mark;
    /** How many marks the row stands for. */
    count?: number;
    /** For a row about a place in which there is something, with what is there. */
    about?: { name: string; href?: string | undefined; line: string } | undefined;
    onSelect: () => void;
    /** The row has the mouse or the focus, or lost it. */
    onPoint?: ((isPointed: boolean) => void) | undefined;
  }
  /** A mark in a list of the map. The name leads to its page and the mark to its spot, as in the lists beside a map. */
  const { mark, count = 1, about, onSelect, onPoint }: Props = $props();
  const { row } = $derived(mark);
  const name = $derived(about?.name ?? row.name);
  const line = $derived(about?.line ?? row.lines[0]);
</script>

{#snippet lead()}
  <span class:pictured={!about && row.look}>
    {#if !about && row.look}<Icon look={row.look} size={28} />{/if}
    <Show kind={row.kind} {name} unconfirmed={row.unconfirmed !== undefined} onShow={onSelect} />
  </span>
{/snippet}

<ListRow
  {name}
  href={about ? about.href : row.href}
  many={count > 1 ? `${count}` : null}
  lines={line ? [[{ text: line }]] : []}
  mark={lead}
  {onPoint}
/>

<style>
  span {
    display: grid;
    place-items: center;
    width: 2.625rem;
    min-height: 2.75rem;
  }
  span > :global(*) {
    grid-area: 1 / 1;
  }
  span > :global(button) {
    margin: 0;
  }
  /* The mark takes a corner of the picture, and its button covers all of it. */
  .pictured > :global(button) {
    place-items: end;
  }
  .pictured > :global(button svg) {
    width: 1.125rem;
    height: 1.125rem;
  }
</style>
