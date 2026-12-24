<script lang="ts">
  import Cards from "./Cards.svelte";
  import Part from "./Part.svelte";
  import type { Group } from "./rows.ts";

  interface Props {
    groups: readonly Group[];
    /** The id of the one that the map shows. */
    chosen?: string | undefined;
  }
  /** Rows of cards across the page. Short groups share a row, and a card is equally wide in all of them. */
  const { groups, chosen }: Props = $props();
  /** A heading needs the room of two cards. */
  const span = (count: number, most: number) => Math.min(Math.max(count, 2), most);
</script>

<div class="groups">
  {#each groups as { id, title, cards } (id)}
    <div style:--wide={span(cards.length, 6)} style:--narrow={span(cards.length, 4)}>
      <Part {id} {title}><Cards items={cards} {chosen} isSlim /></Part>
    </div>
  {/each}
</div>

<style>
  .groups {
    /* The columns of the page decide how wide a card is. */
    --least: 0rem;
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-part) 1.25rem;
    padding: 0 var(--sides);
  }
  .groups > div {
    --columns: var(--wide);
    grid-column: span var(--wide);
  }
  @media (max-width: 62rem) {
    .groups {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .groups > div {
      --columns: var(--narrow);
      grid-column: span var(--narrow);
    }
  }
  @media (max-width: 40rem) {
    .groups {
      grid-template-columns: minmax(0, 1fr);
    }
    .groups > div {
      --columns: 2;
      grid-column: auto;
    }
  }
</style>
