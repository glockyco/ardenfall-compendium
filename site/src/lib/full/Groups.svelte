<script lang="ts">
  import Cards from "./Cards.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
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
  {#each groups as { id, title, cards, flights } (id)}
    <div style:--wide={span(cards.length, 6)} style:--narrow={span(cards.length, 4)}>
      <Part {id} {title}>
        {#each flights ?? [{ way: [], cards }] as part, index (index)}
          {#if part.way.length > 0}<p><Pieces pieces={part.way} /></p>{/if}
          <Cards items={part.cards} {chosen} isSlim />
        {/each}
      </Part>
    </div>
  {/each}
</div>

<style>
  .groups {
    /* The columns of the page decide how wide a card is. */
    --least: 0rem;
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-part) var(--space-5);
  }
  .groups > div {
    --cards: var(--wide);
    grid-column: span var(--wide);
  }
  p {
    margin-bottom: var(--space-3);
  }
  p:not(:first-child) {
    margin-top: var(--space-5);
  }
  @media (max-width: 62rem) {
    .groups {
      column-gap: var(--space-3);
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .groups > div {
      --cards: var(--narrow);
      grid-column: span var(--narrow);
    }
  }
  @media (max-width: 40rem) {
    .groups {
      grid-template-columns: minmax(0, 1fr);
    }
    .groups > div {
      --cards: 2;
      grid-column: auto;
    }
  }
</style>
