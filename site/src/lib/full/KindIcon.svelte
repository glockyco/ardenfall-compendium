<script lang="ts">
  import { kinds } from "./marks.ts";

  /** The mark of a kind as it stands on the map, for lists and buttons. */
  const { id, unconfirmed = false }: { id: string; unconfirmed?: boolean } = $props();
  const kind = $derived(kinds.find((each) => each.id === id)!);
</script>

<svg class:unconfirmed viewBox="0 0 24 24" aria-hidden="true" style:--tone="var({kind.tone})">
  <circle cx="12" cy="12" r="10.5" />
  <path d={kind.drawing} fill-rule="evenodd" transform="translate(4 4)" />
</svg>

<style>
  svg {
    flex: none;
    width: 1.625rem;
    height: 1.625rem;
    fill: var(--ground-deep);
  }
  circle {
    fill: var(--tone);
  }
  .unconfirmed {
    fill: var(--tone);
  }
  .unconfirmed circle {
    fill: none;
    stroke: var(--tone);
    stroke-width: 1.8;
    stroke-dasharray: 3.6 2.6;
  }
</style>
