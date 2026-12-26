<script lang="ts">
  import type { PageData } from "../../routes/(full)/people/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { described, hasGuide, titled } from "#lib/build.ts";
  import { rulesPath } from "#lib/site.ts";
  import Banner from "./Banner.svelte";
  import CastHero from "./CastHero.svelte";
  import CastPage from "./CastPage.svelte";
  import Day from "./Day.svelte";
  import Homes from "./Homes.svelte";
  import { textOf } from "./links.ts";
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
  /** So many kinds of goods stand beside the map and the short parts below it. The others follow in two columns. */
  const open = $derived.by(() => {
    const parts = data.quests.length + data.services.length + data.gifts.length + hours.length + data.pockets.length + data.worn.length; // prettier-ignore
    let room = 9 + parts / 2;
    const tooMany = data.stock.findIndex(({ wares }) => (room -= 1 + Math.min(wares.length, OPEN)) < 0); // prettier-ignore
    return tooMany < 0 ? data.stock.length : Math.max(tooMany, 1);
  });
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
    `Prices are for a new character with 5 Charisma. They get lower with more Speech and Charisma and when ${data.isMany ? "they like" : `${data.name} likes`} you, and a little higher in raggy clothes.`,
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
  description={described(textOf(data.opening))}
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

{#snippet kind()}{data.kind}{/snippet}
{#snippet voice()}{#if data.voice}<Quote text={data.voice} />{/if}{/snippet}
{#snippet shelves(some: typeof data.stock)}
  {#each some as { title, note, wares: list } (title)}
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
{/snippet}
{#snippet terms()}
  <Part title="Prices" level="h3">
    {#each prices as text (text)}<p class="before">{text}</p>{/each}
  </Part>
  {#if data.buys.length > 0}
    <Part title="Buys" level="h3">
      {#each data.buys as text (text)}<p class="before">{text}</p>{/each}
      {#if hasGuide}<p><a href="{rulesPath}#money">Money and trade</a></p>{/if}
    </Part>
  {/if}
{/snippet}
{#snippet rest()}
  <div class="goods rest">
    {@render shelves(data.stock.slice(open))}
    {@render terms()}
  </div>
{/snippet}

{#snippet top()}
  {#if data.photos.cutout}
    <Banner
      name={data.name}
      opening={data.opening}
      unconfirmed={data.unconfirmed}
      figure={data.photos.cutout}
      scene={data.backdrop}
      glance={data.glance}
      kind={data.kind ? kind : undefined}
    >
      {@render voice()}
    </Banner>
  {:else}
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
  {/if}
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
    <Part id="services" title="Services" isMinor>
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
  <div class="others">
    {@render services()}
    {@render others(chosen, show)}
    {@render day(chosen, show)}
    {@render pockets()}
  </div>
{/snippet}

<CastPage
  name={data.name}
  beside={sells ? beside : undefined}
  more={open < data.stock.length ? rest : undefined}
  {rows}
  first={data.usual}
  names={data.names}
  worldMap={data.worldMap}
  {top}
  below={data.sayings.length > 0 ? below : undefined}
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
      <div class="goods">
        <Part id="shop" title="For sale">
          {#each [...data.shopNotes, ...(data.closed ? [data.closed] : []), ...(isAlways ? [`${ALWAYS}.`] : [])] as note (note)}
            <p class="before">{note}</p>
          {/each}
          {@render shelves(data.stock.slice(0, open))}
          {#if open === data.stock.length}{@render terms()}{/if}
        </Part>
      </div>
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
  /* The goods stand below each other, so that no name and no price breaks. */
  .goods {
    --columns: 1;
  }
  @media (min-width: 62.01rem) {
    .rest {
      columns: 2;
      column-gap: var(--space-5);
    }
    .rest > :global(section) {
      break-inside: avoid;
      margin-top: 0;
      padding-bottom: var(--space-4);
    }
  }
  @container (min-width: 32rem) {
    .others {
      columns: 2;
      column-gap: var(--space-4);
    }
    .others > :global(section) {
      break-inside: avoid;
      margin-top: 0;
      padding-bottom: var(--space-4);
    }
  }
</style>
