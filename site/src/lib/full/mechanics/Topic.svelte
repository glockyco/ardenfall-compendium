<script lang="ts">
  import type { Drawings, ShownTopic } from "../mechanics.server.ts";
  import Part from "../Part.svelte";
  import Pieces from "../Pieces.svelte";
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
      <ul class="notes">
        {#each notes as { id: noteId, title: name, pieces } (noteId)}
          <li>
            <Part id={noteId} title={name} level="h3"><p><Pieces {pieces} /></p></Part>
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
  .notes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
    gap: var(--space-4) var(--space-5);
    margin-top: var(--space-5);
  }
  .notes > li {
    max-width: var(--reading);
  }
</style>
