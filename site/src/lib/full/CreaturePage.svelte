<script lang="ts">
  import type { PageData } from "../../routes/(full)/creatures/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import Banner from "./Banner.svelte";
  import CreatureHero from "./CreatureHero.svelte";
  import CastPage from "./CastPage.svelte";
  import Homes from "./Homes.svelte";
  import { type Piece, textOf } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import LoreNotes from "./LoreNotes.svelte";
  import type { MapTie } from "./maptie.svelte.ts";
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Quote from "./Quote.svelte";
  import type { Row } from "./rows.ts";
  import Rows from "./Rows.svelte";
  import Sayings from "./Sayings.svelte";
  import { capitalized, splitPlace } from "./words.ts";

  const { data }: { data: PageData } = $props();
  const MOST = 5;
  const first = $derived(data.homes);
  /**
   * The place whose numbers the page shows: the one that the reader chose, or else the first that needs no
   * special way, with the weakest.
   */
  const placeAt = (chosen: string | undefined) => data.homes.find(({ id }) => id === chosen) ?? first.find(({ way }) => !way) ?? first[0] ?? data.homes[0]; // prettier-ignore
  const viewAt = (chosen: string | undefined) => data.views[placeAt(chosen)?.view ?? 0]!;
  const isOne = $derived(data.views.length === 1);
  /** The level belongs to a place when it isn't the same in all of them. */
  const glanceAt = (chosen: string | undefined) => {
    const { glance } = viewAt(chosen);
    const place = placeAt(chosen);
    return isOne || !place
      ? glance
      : glance.map((side) => side.map((fact) => fact.label === "Level" ? { ...fact, value: `${typeof fact.value === "string" ? fact.value : textOf(fact.value)} (${splitPlace(place.name).join("")})` } : fact)) as typeof glance; // prettier-ignore
  };
  /** Each place has two pieces: the word before it and its name. */
  const FEW = 2;
  /** Where a group lives: `In Westford and in Eastford` or a number of places. */
  const whichOf = ({ places, names }: (typeof data.drops)[number], isOther: boolean): Piece[] => {
    const count = names.length;
    if (count > FEW) return [{ text: `In ${count} ${isOther ? "other " : ""}places` }];
    // Without a word before it, the name begins the heading.
    const at = places.findIndex(({ text }) => text !== "");
    return places.map((piece, index) => index === at ? { ...piece, text: capitalized(piece.text) } : piece); // prettier-ignore
  };
  /** What is dropped at the place that the page shows stands open. */
  const dropsAt = (chosen: string | undefined) => {
    const place = placeAt(chosen)?.name;
    const isHere = ({ names }: (typeof data.drops)[number]) => names.includes(splitPlace(place ?? "")[1]); // prettier-ignore
    const here = data.drops.find(isHere) ?? data.drops[0];
    return { here, others: data.drops.filter((group) => group !== here) };
  };
  const hasLore = $derived(data.story !== null || data.lore.length > 0);
  /** A text about the creature names the books that matter, so the lines found by its name go. */
  const sayings = $derived(data.story ? [] : data.sayings);
  /** The parts in their order. Where nothing drops in the chosen place, it still drops elsewhere. */
  const parts = $derived.by(() => {
    return [
      { id: "homes", title: "Places" },
      { id: "fight", title: "Combat" },
      ...(data.drops.some(({ drops }) => drops.length > 0)
        ? [{ id: "drops", title: "Drops" }]
        : []),
      ...(data.quests.length > 0 ? [{ id: "quests", title: data.quests.length === 1 ? "Quest" : "Quests" }] : []), // prettier-ignore
      ...(data.callers.length > 0 ? [{ id: "callers", title: "Summoned by" }] : []),
      ...(hasLore ? [{ id: "lore", title: "Lore" }] : []),
      ...(data.notes ? [{ id: "notes", title: "Journal notes" }] : []),
      ...(sayings.length > 0 ? [{ id: "sayings", title: "In books and on items" }] : []),
    ];
  });
</script>

<Head
  title={data.name}
  description={[textOf(data.opening), `${data.numbers}.`].join(" ").trim()}
  path="/creatures/{data.address}"
/>

{#snippet lore()}
  <LoreNotes notes={data.lore} story={data.story} />
  {#if data.notes}
    <Part id="notes" title="Journal notes">
      <p><Pieces pieces={data.notes.intro} /></p>
      {#each data.notes.notes as { text, kills } (kills)}
        <Quote {text}>After {kills} kills</Quote>
      {/each}
    </Part>
  {/if}
  {#if sayings.length > 0}
    <Part id="sayings" title="In books and on items"><Sayings {sayings} /></Part>
  {/if}
{/snippet}
{#snippet top({ chosen }: MapTie<Row>)}
  {#if data.figure}
    <CreatureHero
      name={data.name}
      figure={data.figure}
      scene={data.scene}
      glance={glanceAt(chosen)}
    />
  {:else}
    <Banner name={data.name} scene={data.photos.scene} glance={glanceAt(chosen).flat()} />
  {/if}
{/snippet}

{#snippet list(drops: (typeof data.drops)[number]["drops"])}
  <Rows>
    {#each drops as { name, href, look, amount, chance } (name)}
      <ListRow {name} {href} look={look ?? ""} many={amount} value={chance} />
    {/each}
  </Rows>
{/snippet}
{#snippet places()}
  <Part id="homes" title="Places">
    <Homes homes={data.homes} most={MOST} />
  </Part>
{/snippet}

{#snippet spoils({ chosen }: MapTie<Row>)}
  {@const { here, others } = dropsAt(chosen)}
  {#if here && here.drops.length + others.length > 0}
    <Part id="drops" title="Drops">
      {#if others.length > 0}
        <p><Pieces pieces={whichOf(here, false)} />:</p>
      {/if}
      {@render list(here.drops)}
      {#each others as group (textOf(group.places))}
        {@const { places: own, drops } = group}
        <More title={textOf(whichOf(group, true))}>
          {#if own.length / 2 > FEW}<p><Pieces pieces={own} /></p>{/if}
          {@render list(drops)}
        </More>
      {/each}
    </Part>
  {/if}
  {#if data.quests.length > 0}
    <Part id="quests" title={data.quests.length === 1 ? "Quest" : "Quests"}>
      <Rows>
        {#each data.quests as { name, href, look, lines } (href)}
          <ListRow {name} {href} {look} {lines} />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if data.callers.length > 0}
    <Part id="callers" title="Summoned by">
      <Rows>
        {#each data.callers as { name, href } (href)}<ListRow {name} {href} />{/each}
      </Rows>
    </Part>
  {/if}
{/snippet}

<CastPage
  {parts}
  name={data.name}
  rows={data.homes}
  first={first.length > 0 ? first : data.homes}
  names={data.names}
  insides={data.insides}
  worldMap={data.worldMap}
  {top}
  still={data.still}
  circles={data.circles}
  rest={data.drops.some(({ drops }) => drops.length > 0) ||
  data.quests.length + data.callers.length > 0
    ? spoils
    : undefined}
  below={hasLore || data.notes || sayings.length > 0 ? lore : undefined}
>
  {#snippet children({ chosen })}
    {@const { advice, armor, attacks } = viewAt(chosen)}
    <!-- The numbers below follow the place that the reader chooses. -->
    {@render places()}
    {#if data.warnings.length + advice.length + attacks.length > 0 || armor}
      <Part id="fight" title="Combat">
        {#each data.warnings as pieces (textOf(pieces))}<p><Pieces {pieces} /></p>{/each}
        {#if advice.length > 0}
          <ul>
            {#each advice as pieces, at (at)}<li><p><Pieces {pieces} /></p></li>{/each}
          </ul>
        {/if}
        {#if armor}<p>{armor}</p>{/if}
        {#if attacks.length > 0}
          <More title="Full stats">
            <Rows>
              {#each attacks as { name, damage, notes }, at (at)}
                <ListRow {name} value={damage} unit="damage" lines={[[{ text: notes }]]} />
              {/each}
            </Rows>
          </More>
        {/if}
      </Part>
    {/if}
  {/snippet}
</CastPage>

<style>
  ul {
    display: grid;
    gap: var(--space-2);
  }
</style>
