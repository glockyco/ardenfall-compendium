<script lang="ts">
  import type { Drawings, ShownTopic } from "../mechanics.server.ts";
  import Part from "../Part.svelte";
  import Pieces from "../Pieces.svelte";
  import Table from "../Table.svelte";
  import Armor from "./Armor.svelte";
  import Bounty from "./Bounty.svelte";
  import Controls from "./Controls.svelte";
  import Casting from "./Casting.svelte";
  import Doses from "./Doses.svelte";
  import Effects from "./Effects.svelte";
  import Healing from "./Healing.svelte";
  import Hits from "./Hits.svelte";
  import Levels from "./Levels.svelte";
  import Locks from "./Locks.svelte";
  import Night from "./Night.svelte";
  import Shot from "./Shot.svelte";
  import Prices from "./Prices.svelte";
  import Sneaking from "./Sneaking.svelte";

  interface Props {
    topic: ShownTopic;
    drawings: Drawings;
  }
  /** One rule of the game: what to do, a drawing with the numbers, and what the drawing leaves open. */
  const { topic, drawings }: Props = $props();
  const { id, title, advice, lead, notes } = $derived(topic);
</script>

<Part {id} {title}>
  <div class="topic">
    <p class="lead"><Pieces pieces={[...advice, { text: " " }, ...lead]} /></p>
    <div class="drawing">
      {#if id === "controls"}<Controls />
      {:else if id === "healing"}<Healing data={drawings.healing} />
      {:else if id === "fighting"}<Hits data={drawings.hits} />
      {:else if id === "weapons"}<div class="tables"><Table {...drawings.weapons} /></div>
      {:else if id === "moving"}
        <div class="tables">
          {#each drawings.moving as table (table.title)}<Table {...table} isShort />{/each}
        </div>
      {:else if id === "effects"}<Effects groups={drawings.effects} />
      {:else if id === "armor"}<Armor data={drawings.armor} />
      {:else if id === "spells"}<Casting data={drawings.casting} />
      {:else if id === "potions"}<Doses data={drawings.doses} />
      {:else if id === "lockpicking"}<Locks data={drawings.locks} />
      {:else if id === "bounty"}<Bounty data={drawings.bounty} />
      {:else if id === "money"}<Prices />
      {:else if id === "sneaking"}<Sneaking />
      {:else if id === "night"}<Night />
      {:else}<Levels data={drawings.levels} />{/if}
    </div>
    {#if notes.length > 0}
      <ul class="notes" style:--notes={Math.min(notes.length, 3)}>
        {#each notes as { id: noteId, title: name, pieces, pictures } (noteId)}
          <li>
            <Part id={noteId} title={name} level="h3">
              <p><Pieces {pieces} /></p>
              {#if pictures.length > 0}
                <div class="pair">
                  {#each pictures as shot (shot.name)}
                    <Shot
                      {...shot}
                      width={480}
                      height={360}
                      sizes="(max-width: 40rem) 50vw, 12rem"
                    />
                  {/each}
                </div>
              {/if}
            </Part>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</Part>

<style>
  .lead {
    max-width: var(--reading);
    font-size: var(--text-lead);
    line-height: 1.4;
  }
  .drawing {
    margin-top: var(--space-3);
  }
  .tables {
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  /* Over the whole page, the numbers would stand far from their names. So the tables have the columns of `Page`. */
  @media (min-width: 62.01rem) {
    .tables {
      grid-template-columns: repeat(12, minmax(0, 1fr));
      align-items: start;
    }
    .tables > :global(:first-child) {
      grid-column: span 7;
    }
    .tables > :global(:last-child:not(:first-child)) {
      grid-column: span 5;
    }
  }
  /* The columns end at about the same height, so no note stands alone in a row of its own. */
  .notes {
    columns: 18rem var(--notes);
    column-gap: var(--space-5);
    margin: var(--space-5) 0 calc(-1 * var(--space-4));
  }
  .notes > li {
    max-width: var(--reading);
    padding-bottom: var(--space-4);
    break-inside: avoid;
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
</style>
