<script lang="ts">
  import Icon from "./Icon.svelte";
  import KindIcon from "./KindIcon.svelte";
  import type { MarkRow } from "./marks.ts";

  /** A mark in a list of the map. It takes a corner of the picture, where there is one. */
  const { row }: { row: MarkRow } = $props();
</script>

{#if row.look}
  <span>
    <Icon look={row.look} size={28} />
    <KindIcon id={row.kind} unconfirmed={row.unconfirmed !== undefined} />
  </span>
{:else}<KindIcon id={row.kind} unconfirmed={row.unconfirmed !== undefined} />{/if}

<style>
  span {
    flex: none;
    display: grid;
    place-items: center;
    width: 2.625rem;
    height: 2.625rem;
    margin-block: 0.125rem;
  }
  span > :global(*) {
    grid-area: 1 / 1;
  }
  span > :global(svg) {
    place-self: end;
    width: 1.125rem;
    height: 1.125rem;
    margin: 0 -0.25rem -0.125rem 0;
  }
</style>
