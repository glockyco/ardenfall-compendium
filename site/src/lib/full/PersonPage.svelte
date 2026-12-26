<script lang="ts">
  import type { PageData } from "../../routes/(full)/people/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { described, isDemo, titled } from "#lib/build.ts";
  import { rulesPath } from "#lib/site.ts";
  import Banner from "./Banner.svelte";
  import CastPage from "./CastPage.svelte";
  import Day from "./Day.svelte";
  import Homes from "./Homes.svelte";
  import { linked, type Piece, textOf } from "./links.ts";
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
  /**
   * So many of each kind on sale stand open. The heading says how many there are, so a buyer sees what kinds there are
   * before all of the goods.
   */
  const OPEN = 3;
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
  const prices = $derived<Piece[][]>([
    [
      {
        text: `Prices are for a new character with 5 Charisma. They get lower with more Speech and Charisma and when ${data.isMany ? "they like" : `${data.name} likes`} you, and a little higher in raggy clothes.`,
      },
    ],
    ...data.priceChanges,
    ...(data.display ? [[{ text: data.display }]] : []),
    ...data.buys.map((text) => [{ text }]),
  ]);
  /** The first sentence and the map say it all: one place, at any time. */
  const isStanding = $derived(
    data.homes.length === 1 && data.homes[0]!.spots.length > 0 && data.homes[0]!.lines.length === 0,
  );
</script>

<Head
  title={titled(data.name)}
  description={described(textOf(data.opening))}
  path="/people/{data.address}"
/>

<!-- `said` is the note that stands above them already, such as the days on which all versions are there. -->
{#snippet wares(list: readonly Ware[], said: string | null = null)}
  <Rows>
    {#each list as { name, href, look, price, note, named, isOnly, versions } (name)}
      <ListRow
        {name}
        {href}
        look={look ?? ""}
        value={price}
        unit={money}
        lines={note && note !== said && !versions ? [linked(note, named ?? [])] : []}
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

{#snippet kind()}{data.kind}{/snippet}
{#snippet voice()}{#if data.voice}<Quote text={data.voice} />{/if}{/snippet}
{#snippet shelves(some: typeof data.stock)}
  {#each some as { title, note, wares: list } (title)}
    {@const limit = title === ALWAYS || list.length - OPEN <= 2 ? list.length : OPEN}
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
{/snippet}
{#snippet terms()}
  <Part id="prices" title="Prices">
    {#each prices as pieces, at (at)}<p class="before"><Pieces {pieces} /></p>{/each}
    {#if isDemo}<p><a href="{rulesPath}#money">Money and trade</a></p>{/if}
  </Part>
{/snippet}

{#snippet top()}
  <Banner
    name={data.name}
    opening={data.opening}
    unconfirmed={data.unconfirmed}
    figure={data.figure}
    scene={data.backdrop}
    glance={data.glance}
    what={data.kind ? kind : undefined}
  >
    {@render voice()}
  </Banner>
{/snippet}

{#snippet day(chosen: string | undefined, show: ((id: string) => void) | undefined)}
  {#if hours.length > 0}
    <Part id="day" title={only ? `A day in ${only.name}` : "A day"}>
      {#if data.dayLine}<p>{data.dayLine}</p>
      {:else}<Day {hours} {chosen} onShow={show} isOnePlace={false} />{/if}
    </Part>
  {/if}
{/snippet}
{#snippet services()}
  {#if data.rides.length > 0}
    <Part id="travel" title="Travel">
      <Rows>
        {#each data.rides as { name, href, price, look } (name)}
          <ListRow {name} {href} {look} value={`${price}`} unit={money} />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if data.services.length + data.losses.length > 0}
    <Part id="services" title="Services">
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
    <Part id="quests" title={data.quests.length === 1 ? "Quest" : "Quests"}>
      <Rows>
        {#each data.quests as { name, href, look, lines, unconfirmed } (name)}
          <ListRow
            {name}
            {href}
            {look}
            lines={unconfirmed ? [...lines, [{ text: `Unconfirmed. ${unconfirmed}` }]] : lines}
          />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if data.gifts.length > 0}
    <Part id="gifts" title="Gifts">
      {#each data.gifts as { needed, wares: list } (needed)}
        {@render wares(list)}
        {#if needed}<p class="after">{needed}</p>{/if}
      {/each}
    </Part>
  {/if}
  {#if !isStanding && homes.length > 0}
    <Part id="homes" title="Places">
      {#each data.homeNotes as pieces, at (at)}<p class="before"><Pieces {pieces} /></p>{/each}
      <Homes {homes} most={6} {chosen} onShow={show} said={data.unconfirmed} />
    </Part>
  {/if}
{/snippet}
{#snippet pockets()}
  {#if data.pockets.length > 0}
    <Part id="pockets" title="Pickpocketing">
      <p class="before">You can pickpocket it or take it from the body.</p>
      {@render wares(data.pockets)}
    </Part>
  {/if}
  {#if data.worn.length > 0}
    <Part id="carries" title={data.wearsAll ? "Wears" : "Carries"}>
      <p class="before">
        {#if data.canBePickpocketed && !data.wearsAll}
          You can only take what they wear from the body. You can also pickpocket the rest.
        {:else}
          You can only take it from the body.
        {/if}
      </p>
      {@render wares(data.worn)}
    </Part>
  {/if}
{/snippet}

{#snippet below()}
  {#if data.sayings.length > 0}
    <Part id="sayings" title="In books and on items"><Sayings sayings={data.sayings} /></Part>
  {/if}
{/snippet}

<!-- A trader is first of all a shop. What else there is to them stands below the map. -->
{#snippet beside(chosen: string | undefined, show: ((id: string) => void) | undefined)}
  {@render services()}
  {@render others(chosen, show)}
  {@render day(chosen, show)}
  {@render terms()}
  {@render pockets()}
{/snippet}

<CastPage
  name={data.name}
  side={sells ? beside : undefined}
  {rows}
  first={data.usual}
  names={data.names}
  insides={data.insides}
  worldMap={data.worldMap}
  {top}
  below={data.sayings.length > 0 ? below : undefined}
>
  {#snippet children(chosen, show)}
    {#if sells}
      <Part id="shop" title="For sale">
        {#if show && data.usual.some(({ spots }) => spots.length > 0)}
          {@const { id } = data.usual.find(({ spots }) => spots.length > 0)!}
          <!-- Back from the map, the page looks for this row. -->
          <p class="find" {id}>
            <button type="button" class="link" onclick={() => show(id)}>
              Show {data.name} on the map
            </button>
          </p>
        {/if}
        {#each data.shopNotes as pieces, at (at)}<p class="before"><Pieces {pieces} /></p>{/each}
        {#each [...(data.closed ? [data.closed] : []), ...(isAlways ? [`${ALWAYS}.`] : [])] as note (note)}
          <p class="before">{note}</p>
        {/each}
        {@render shelves(data.stock)}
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
  .find {
    margin-bottom: var(--space-3);
  }
  /* Beside the text, the map is in view already. */
  @media (min-width: 62.01rem) {
    .find {
      display: none;
    }
  }
</style>
