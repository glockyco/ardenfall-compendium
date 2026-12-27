<script lang="ts">
  import Cards from "../Cards.svelte";
  import Opening from "../Opening.svelte";
  import Part from "../Part.svelte";
  import { pocketOdds, pocketStats } from "../character/pockets.ts";
  import YourCharacter from "../character/YourCharacter.svelte";
  import { ruleLink } from "../statlinks.ts";
  import Pieces from "../Pieces.svelte";
  import type { PlaceRow } from "../rows.ts";
  import Hours from "./HourChoice.svelte";
  import PlaceFrame from "./PlaceFrame.svelte";
  import SpotRows from "./SpotRows.svelte";
  import type { VillageData } from "./views.ts";

  /** A village by what a player needs in it: quests, services and who is where, beside the map. Then what is worth a crime. */
  const { data }: { data: VillageData } = $props();
  // svelte-ignore state_referenced_locally
  let hour = $state(data.day[0]?.id);
  const now = $derived(data.day.find(({ id }) => id === hour));
  /** At another hour people stand elsewhere, and their quests and services with them. */
  const at = (row: PlaceRow): PlaceRow => {
    const who = row.spots[0]?.who;
    const there = who && now?.rows.find(({ id }) => id === `who-${who}`);
    return there ? { ...row, spots: there.spots } : row;
  };
  const quests = $derived(data.quests.map(at));
  const help = $derived(data.help.map(at));
  const near = $derived([...quests, ...help, ...(now?.rows ?? [])]);
  /** The chance to take a thing stands where a price would. */
  const pockets = $derived(
    data.pockets.map((row): PlaceRow => ({ ...row, value: pocketOdds(row.pocket) })),
  );
  const others = $derived([...data.houses, ...data.pockets, ...data.worn]);
</script>

<PlaceFrame
  head={data.head}
  name={data.name}
  picture={data.picture}
  marked={near}
  {others}
  centre={data.centre}
  names={data.names}
  worldMap={data.worldMap}
>
  {#snippet above()}<Opening pieces={data.intro} />{/snippet}
  {#snippet beside(shows)}
    <Part id="quests" title="Quests"><SpotRows rows={quests} {shows} /></Part>
    <Part id="services" title="Shops and services"><SpotRows rows={help} {shows} /></Part>
    {#if now}
      <Part id="people" title="People">
        <Hours parts={data.day} bind:chosen={hour} />
        <SpotRows rows={now.rows} {shows} />
      </Part>
    {/if}
  {/snippet}
  {#snippet below(shows)}
    <Part id="near" title="Around {data.name}"><Cards items={data.near} /></Part>
    <Part id="stealing" title="Stealing">
      <p class="note">
        Most things here belong to someone. If anyone sees you taking something, you get a
        <Pieces pieces={[ruleLink("bounty", "bounty"), { text: `. ${data.theft ?? ""}` }]} />
      </p>
      <div class="stealing">
        <div>
          <Part level="h3" title="Houses and stalls"><SpotRows rows={data.houses} {shows} /></Part>
        </div>
        <div>
          <Part level="h3" title="Pickpocketing">
            {#if data.fine}
              <p>
                Crouch behind someone to pickpocket them. A failed attempt gives you {data.fine
                  .least} to
                {data.fine.most} bounty, depending on the value of the thing.
              </p>
            {/if}
            <SpotRows rows={pockets} {shows} />
            <YourCharacter stats={pocketStats} />
          </Part>
          <Part level="h3" title="Only by killing">
            <p>Killing someone gives you {data.killing} bounty if anyone sees it.</p>
            <SpotRows rows={data.worn} {shows} />
          </Part>
        </div>
      </div>
    </Part>
  {/snippet}
</PlaceFrame>

<style>
  .note {
    max-width: 42rem;
    margin-bottom: var(--space-4);
  }
  .stealing {
    --columns: 1;
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  .stealing > div {
    display: grid;
    gap: var(--space-4);
    align-content: start;
  }

  /* The columns of `Page`. */
  @media (min-width: 62.01rem) {
    .stealing {
      grid-template-columns: repeat(12, minmax(0, 1fr));
    }
    .stealing > :first-child {
      grid-column: span 7;
    }
    .stealing > :last-child {
      grid-column: span 5;
    }
  }
</style>
