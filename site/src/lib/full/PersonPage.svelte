<script lang="ts">
  import type { PageData } from "../../routes/(full)/people/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game, hasGuide, titled } from "#lib/build.ts";
  import { rulesPath } from "#lib/site.ts";
  import CastHero from "./CastHero.svelte";
  import CastPage from "./CastPage.svelte";
  import Day from "./Day.svelte";
  import Homes from "./Homes.svelte";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import type { Ware } from "./people.server.ts";
  import Quote from "./Quote.svelte";
  import Rows from "./Rows.svelte";
  import Sayings from "./Sayings.svelte";
  import type { Row } from "./rows.ts";
  import { ALWAYS, money } from "./sources.ts";

  const { data }: { data: PageData } = $props();
  /** How many of each kind on sale stand open. */
  const OPEN = 5;
  const hours = $derived(data.day.map((part, at) => ({ ...part, id: `hour-${at}` })));
  /** The place in which all of the day goes on. */
  const only = $derived(
    hours.every(({ place }) => place && place.href === hours[0]!.place?.href)
      ? hours[0]?.place
      : undefined,
  );
  /** The hours that have a spot of their own on the map. */
  const spots = $derived(
    hours.map(
      ({ id, text, from, spots }): Row => ({ id, kind: "people", name: `${text}, from ${from % 24}:00`, lines: [], spots }), // prettier-ignore
    ),
  );
  const rows = $derived([...data.usual, ...data.homes, ...spots]);
  const sells = $derived(data.stockCount > 0);
  /** The day names its place. Only a home that adds something stands below it. */
  const homes = $derived(
    data.homes.filter(
      ({ lines, unconfirmed, href }) =>
        !only || unconfirmed || lines.length > 0 || href !== only.href,
    ),
  );
  /** Said once when it holds for everything on sale. */
  const isAlways = $derived(
    data.stock.every(({ wares }) =>
      wares.every(({ note, versions }) =>
        versions ? versions.every((each) => each.note === ALWAYS) : note === ALWAYS,
      ),
    ),
  );
  /** Below the goods: what the prices depend on and what else a player can do there. */
  const prices = $derived([
    `These are the prices for a new character with a Charisma of 5. They fall with more Speech and Charisma, and when ${data.isMany ? "they like" : `${data.name} likes`} you. Raggy clothes make them a little higher.`,
    ...data.priceChanges,
    ...(data.display ? [data.display] : []),
  ]);
  /** The first sentence and the map say it all: one place, at any time. */
  const isStanding = $derived(
    data.homes.length === 1 && data.homes[0]!.spots.length > 0 && data.homes[0]!.lines.length === 0,
  );
</script>

<Head
  title={titled(data.name)}
  description="Where to find {data.name} in {game}, and what for."
  path="/people/{data.address}"
/>

<!-- `said` is the note that stands above them already, such as the days on which all versions are there. -->
{#snippet wares(list: readonly Ware[], said: string | null = null)}
  <Rows>
    {#each list as { name, href, look, price, note, isOnly, versions } (name)}
      <ListRow
        {name}
        {href}
        look={look ?? ""}
        value={price}
        unit={money}
        lines={note && note !== said && !versions ? [[{ text: note }]] : []}
        tags={isOnly ? [{ text: "Only here" }] : []}
      >
        {#if versions}
          {@const isEven = versions.every((each) => each.note === versions[0]!.note)}
          <More title={note} isLine>
            {@render ware(versions, isEven ? versions[0]!.note : said)}
          </More>
        {/if}
      </ListRow>
    {/each}
  </Rows>
{/snippet}
{#snippet ware(list: readonly Ware[], said: string | null)}{@render wares(list, said)}{/snippet}

{#snippet top()}
  <CastHero
    name={data.name}
    opening={data.opening}
    unconfirmed={data.unconfirmed}
    photos={data.photos}
    kind={data.kind}
    isPerson
  >
    {#if data.factions.length > 0}
      <p>
        Belongs to the {data.factions.length > 1 ? "factions" : "faction"}
        {#each data.factions as { name, href }, at (href)}{at > 0 ? " and " : ""}<a {href}>
            {name}
          </a>{/each}.
      </p>
    {/if}
    {#if data.voice}<Quote text={data.voice} />{/if}
  </CastHero>
{/snippet}

{#snippet day(chosen: string | undefined, show: ((id: string) => void) | undefined)}
  {#if hours.length > 0}
    <Part id="day" title={only ? `A day in ${only.name}` : "A day"} isMinor>
      {#if data.dayLine}<p>{data.dayLine}</p>
      {:else}<Day {hours} {chosen} onShow={show} isOnePlace={false} />{/if}
    </Part>
  {/if}
{/snippet}
{#snippet services()}
  {#if data.rides.length > 0}
    <Part id="travel" title="Travel" isMinor>
      <Rows>
        {#each data.rides as { name, href, price, look } (name)}
          <ListRow {name} {href} {look} value={`${price}`} unit={money} />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if data.services.length + data.losses.length > 0}
    <Part
      id="services"
      title="What {data.them} {data.them === 'they' ? 'do' : 'does'} for you"
      isMinor
    >
      <Rows>
        {#each data.services as { title, price, lines } (title)}
          <ListRow name={title} value={price} unit={money} {lines} />
        {/each}
      </Rows>
      {#each data.losses as pieces, at (at)}<p class="after"><Pieces {pieces} /></p>{/each}
    </Part>
  {/if}
{/snippet}
{#snippet others(chosen: string | undefined, show: ((id: string) => void) | undefined)}
  {#if data.quests.length > 0}
    <Part id="quests" title={data.quests.length === 1 ? "Quest" : "Quests"} isMinor>
      <Rows>
        {#each data.quests as { name, href, lines, unconfirmed } (name)}
          <ListRow
            {name}
            {href}
            lines={unconfirmed ? [...lines, [{ text: `Unconfirmed. ${unconfirmed}` }]] : lines}
          />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if data.gifts.length > 0}
    <Part id="gifts" title="Gifts" isMinor>
      {#each data.gifts as { needed, wares: list } (needed)}
        {@render wares(list)}
        {#if needed}<p class="after">{needed}</p>{/if}
      {/each}
    </Part>
  {/if}
  {#if !isStanding && homes.length > 0}
    <Part id="homes" title="Places" isMinor>
      {#each data.homeNotes as note (note)}<p class="before">{note}</p>{/each}
      <Homes {homes} most={6} {chosen} onShow={show} said={data.unconfirmed} />
    </Part>
  {/if}
{/snippet}
{#snippet pockets()}
  {#if data.pockets.length > 0}
    <Part id="pockets" title="Pickpocketing" isMinor>
      <p class="before">You can pickpocket it or take it from the body.</p>
      {@render wares(data.pockets)}
    </Part>
  {/if}
  {#if data.worn.length > 0}
    <Part id="carries" title={data.wearsAll ? "Wears" : "Carries"} isMinor>
      <p class="before">
        {#if data.canBePickpocketed && !data.wearsAll}
          What they wear you can only take from the body. The rest you can also pickpocket.
        {:else}
          You can only take it from the body.
        {/if}
      </p>
      {@render wares(data.worn)}
    </Part>
  {/if}
{/snippet}

<!-- A trader is first of all a shop. What else there is to them follows across the page. -->
{#snippet below(chosen: string | undefined, show: ((id: string) => void) | undefined)}
  {#if sells}
    <div class="others">
      {@render services()}
      {@render others(chosen, show)}
      {@render day(chosen, show)}
    </div>
    {@render pockets()}
  {/if}
  {#if data.sayings.length > 0}
    <Part id="sayings" title="In books and on items"><Sayings sayings={data.sayings} /></Part>
  {/if}
{/snippet}

<CastPage
  name={data.name}
  {rows}
  first={data.usual}
  names={data.names}
  worldMap={data.worldMap}
  isTextWide={sells}
  {top}
  below={sells || data.sayings.length > 0 ? below : undefined}
>
  {#snippet children(chosen, show)}
    {#if sells}
      {#if show && data.usual.some(({ spots }) => spots.length > 0)}
        {@const { id } = data.usual.find(({ spots }) => spots.length > 0)!}
        <!-- Back from the map, the page looks for this row. -->
        <p class="find" {id}>
          <button type="button" class="link" onclick={() => show(id)}>
            Show {data.name} on the map
          </button>
        </p>
      {/if}
      <Part id="shop" title="For sale">
        {#each [...data.shopNotes, ...(data.closed ? [data.closed] : []), ...(isAlways ? [`${ALWAYS}.`] : [])] as note (note)}
          <p class="before">{note}</p>
        {/each}
        {#each data.stock as { title, note, wares: list } (title)}
          {@const limit = list.length - OPEN <= 2 ? list.length : OPEN}
          {@const said = isAlways || title === ALWAYS ? ALWAYS : null}
          <Part {title} level="h3">
            {#if note}<p class="before">{note}</p>{/if}
            {@render wares(list.slice(0, limit), said)}
            {#if list.length > limit}
              <More title="{list.length - limit} more">
                {@render wares(list.slice(limit), said)}
              </More>
            {/if}
          </Part>
        {/each}
        <Part title="Prices" level="h3">
          {#each prices as text (text)}<p class="before">{text}</p>{/each}
        </Part>
        {#if data.buys.length > 0}
          <Part title="Buys" level="h3">
            {#each data.buys as text (text)}<p class="before">{text}</p>{/each}
            {#if hasGuide}<p><a href="{rulesPath}#money">Money and trade</a></p>{/if}
          </Part>
        {/if}
      </Part>
    {:else}
      {@render services()}
      {@render others(chosen, show)}
      {@render day(chosen, show)}
      {@render pockets()}
    {/if}
  {/snippet}
</CastPage>

<style>
  .before,
  .after {
    color: var(--ink-soft);
  }
  .before {
    margin-bottom: var(--space-2);
  }
  .after {
    margin-top: var(--space-1);
  }
  /* Beside the text, the map is in view already. */
  @media (min-width: 62.01rem) {
    .find {
      display: none;
    }
  }
  .others {
    margin-bottom: var(--space-part);
  }
  @media (min-width: 62.01rem) {
    .others {
      --columns: 1;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--space-4);
    }
    .others > :global(section:not(:first-child)) {
      margin-top: 0;
    }
  }
</style>
