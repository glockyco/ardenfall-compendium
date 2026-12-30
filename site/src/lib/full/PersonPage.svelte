<script lang="ts">
  import type { PageData } from "../../routes/(full)/people/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { described, titled } from "#lib/build.ts";
  import { ruleLink, ruleUrl } from "./statlinks.ts";
  import Banner from "./Banner.svelte";
  import CastPage from "./CastPage.svelte";
  import Dialogue from "./Dialogue.svelte";
  import Doubt from "./Doubt.svelte";
  import Homes from "./Homes.svelte";
  import Hours from "./Hours.svelte";
  import { linked, type Piece, textOf } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import type { MapTie } from "./maptie.svelte.ts";
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import type { Ware } from "./people.server.ts";
  import type { Row } from "./rows.ts";
  import Quote from "./Quote.svelte";
  import Rows from "./Rows.svelte";
  import Schedule from "./Schedule.svelte";
  import Sayings from "./Sayings.svelte";
  import { ALWAYS, money } from "./sources.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import { pocketOdds, pocketStats } from "./character/pockets.ts";
  import { tradeStats } from "./character/selling.ts";

  const { data }: { data: PageData } = $props();
  /**
   * So many of each kind on sale stand open. The heading says how many there are, so a buyer sees what kinds there are
   * before all of the goods.
   */
  const OPEN = 3;
  /** Who does the same at every hour needs no list of them. */
  const hasDay = $derived(data.day.length > 1);
  /** Where they are through the day says more than the one spot where they stand in the files of the game. */
  const first = $derived(
    data.shop ? data.homes : data.day.some(({ spots }) => spots.length > 0) ? data.day : data.usual,
  );
  const rows = $derived([...data.usual, ...data.homes, ...data.day]);
  const them = $derived(data.isMany || !data.gender ? "them" : data.gender === "Male" ? "him" : "her"); // prettier-ignore
  /** The place in which all of the day goes on. */
  const isOnePlace = $derived(hasDay && data.day.every(({ lines }) => lines.every((line) => !line.some(({ href }) => href?.startsWith("/places/"))))); // prettier-ignore
  const sells = $derived(data.stockCount > 0);
  /** The day names its place. Only a home that adds something stands below it. */
  const homes = $derived(
    data.homes.filter(
      ({ lines, unconfirmed, href }) =>
        !isOnePlace || unconfirmed || lines.length > 0 || href !== data.homes[0]?.href,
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
        text: `Speech and Charisma lower these prices. They also depend on how much ${data.isMany ? "they like" : `${data.name} likes`} you, and raggy clothes make that worse.`,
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
  /** Someone who does nothing for a player. Their day then takes the wide column, or their equipment stands open in it. */
  const isPlain = $derived(
    !sells &&
      data.talks.length +
        data.quests.length +
        data.gifts.length +
        data.rides.length +
        data.services.length +
        data.losses.length ===
        0 && // prettier-ignore
      (isStanding || homes.length === 0),
  );
  /**
   * So few goods that the column beside the map would end early. What else there is to a merchant then follows them
   * there, and not below the map.
   */
  const isSmall = $derived(sells && data.stockCount <= 8);
  /** The titles of the parts, which the links to them share. */
  const titles = $derived({
    shop: "For sale",
    dialogue: "Dialogue",
    day: "Schedule",
    travel: "Travel",
    services: "Services",
    quests: data.quests.length === 1 ? "Quest" : "Quests",
    gifts: "Gifts",
    homes: data.isDayOfEach ? "Schedule" : "Places",
    prices: "Prices",
    pockets: "Pickpocketing",
    carries: data.wearsAll ? "Equipment" : "Belongings",
    sayings: "In books and on items",
  });
  /** Those of a trader. Nobody else has enough of them to need links. */
  const parts = $derived.by(() => {
    if (!sells) return [];
    const shown: Record<keyof typeof titles, boolean> = {
      shop: true,
      dialogue: data.talks.length > 0,
      day: hasDay,
      travel: data.rides.length > 0,
      services: data.services.length + data.losses.length > 0,
      quests: data.quests.length > 0,
      gifts: data.gifts.length > 0,
      homes: !isStanding && homes.length > 0,
      prices: true,
      pockets: data.pockets.length > 0,
      carries: data.worn.length > 0,
      sayings: data.sayings.length > 0,
    };
    const all = Object.keys(shown) as (keyof typeof titles)[];
    const isBeside = (id: keyof typeof titles) => /^(?:day|prices|pockets|carries)$/.test(id);
    // With few goods, the column beside the map holds these and the wide one everything else.
    const order = isSmall ? [...all.filter((id) => !isBeside(id) && id !== "sayings"), ...all.filter(isBeside), "sayings" as const] : all; // prettier-ignore
    return order.filter((id) => shown[id]).map((id) => ({ id, title: titles[id] }));
  });
  /** Only what a thief gets from them is left to tell, and it begins beside the map. */
  const isBare = $derived(isPlain && !hasDay);
</script>

<Head
  title={titled(data.name)}
  description={described(textOf(data.opening))}
  path="/people/{data.address}"
/>

<!-- `said` is the note that stands above them already, such as the days on which all versions are there. -->
{#snippet wares(list: readonly Ware[], said: string | null = null)}
  <Rows>
    {#each list as each (each.name)}
      {@const { name, href, look, price, asks, pocket, note, named, use, isOnly, versions } = each}
      <ListRow
        {name}
        {href}
        look={look ?? ""}
        {asks}
        value={price ?? (pocket ? pocketOdds(pocket) : null)}
        unit={price === null ? (pocket ? "chance" : undefined) : money}
        lines={use ? [use] : note && note !== said && !versions ? [linked(note, named ?? [])] : []}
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
{#snippet dialogue()}
  {#if data.talks.length > 0}
    <Dialogue id="dialogue" title={titles.dialogue} talks={data.talks} />
  {/if}
{/snippet}
{#snippet terms()}
  <Part id="prices" title={titles.prices}>
    {#each prices as pieces, at (at)}<p class="before"><Pieces {pieces} /></p>{/each}
    <YourCharacter stats={tradeStats} />
    <p><a href={ruleUrl("money")}>Trading</a></p>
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

{#snippet line(tie: MapTie<Row>)}
  <Hours
    hours={data.day}
    chosen={tie.chosen}
    onShow={tie.isReady && !tie.isLost ? tie.show : undefined}
  />
{/snippet}
{#snippet day()}
  {#if hasDay}
    <Part id="day" title={titles.day}>
      <Schedule hours={data.day} />
    </Part>
  {/if}
{/snippet}
{#snippet services()}
  {#if data.rides.length > 0}
    <Part id="travel" title={titles.travel}>
      {#each data.rideNotes as pieces, at (at)}<p class="before"><Pieces {pieces} /></p>{/each}
      {#if data.rideDoubt}<p class="before"><Doubt text={data.rideDoubt} /></p>{/if}
      <Rows>
        {#each data.rides as { name, href, price, arrival, look, unconfirmed } (name)}
          <ListRow
            {name}
            {href}
            {look}
            value={`${price}`}
            unit={money}
            lines={[
              ...(arrival ? [arrival] : []),
              ...(unconfirmed ? [[{ text: `Unconfirmed. ${unconfirmed}` }]] : []),
            ]}
          />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if data.services.length + data.losses.length > 0}
    <Part id="services" title={titles.services}>
      <Rows>
        {#each data.services as { title, price, lines } (title)}
          <ListRow name={title} value={price} unit={money} {lines} />
        {/each}
      </Rows>
      {#each data.losses as pieces, at (at)}<p class="after"><Pieces {pieces} /></p>{/each}
    </Part>
  {/if}
{/snippet}
{#snippet others()}
  {#if data.quests.length > 0}
    <Part id="quests" title={titles.quests}>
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
    <Part id="gifts" title={titles.gifts}>
      {#each data.gifts as { needed, wares: list } (needed)}
        {@render wares(list)}
        {#if needed}<p class="after">{needed}</p>{/if}
      {/each}
    </Part>
  {/if}
  {#if !isStanding && homes.length > 0}
    <Part id="homes" title={titles.homes}>
      {#each data.homeNotes as pieces, at (at)}<p class="before"><Pieces {pieces} /></p>{/each}
      <Homes {homes} most={6} said={data.unconfirmed} />
    </Part>
  {/if}
{/snippet}
{#snippet stolen()}
  {#if data.pockets.length > 0}
    <Part id="pockets" title={titles.pockets}>
      <p class="before">
        Crouch behind {them} to pickpocket {them}.
        {#if data.fine}
          If you fail, you get a
          <Pieces pieces={[ruleLink("bounty", "bounty")]} />
          of {data.fine.least === data.fine.most
            ? data.fine.least
            : `${data.fine.least} to ${data.fine.most}`}.
        {:else if !data.isLawful}
          You don't get a bounty for crimes against {them}.
        {/if}
      </p>
      {@render wares(data.pockets)}
      <YourCharacter stats={pocketStats} />
    </Part>
  {/if}
  {#if data.worn.length > 0}
    <Part id="carries" title={titles.carries}>
      <p class="before">
        You only get these by killing {them}.
        {#if data.kill}If anyone sees you, you get a {data.kill}.{/if}
      </p>
      {#if isBare}{@render wares(data.worn)}
      {:else}<More count={data.worn.length} title="Show all {data.worn.length}">
          {@render wares(data.worn)}
        </More>{/if}
    </Part>
  {/if}
{/snippet}

{#snippet below()}
  {#if data.sayings.length > 0}
    <Part id="sayings" title={titles.sayings}><Sayings sayings={data.sayings} /></Part>
  {/if}
{/snippet}

<!-- A trader is first of all a shop. What else there is to them stands below the map. -->
{#snippet beside()}
  {@render day()}
  {#if !isSmall}
    {@render services()}
    {@render others()}
  {/if}
  {@render terms()}
  {@render stolen()}
{/snippet}

<CastPage
  {parts}
  name={data.name}
  under={hasDay ? line : undefined}
  rest={!sells && !isBare && data.pockets.length + data.worn.length > 0 ? stolen : undefined}
  side={sells ? beside : hasDay && !isPlain ? day : undefined}
  still={data.still}
  legend={data.day.length === 1 && data.homes.length === 1 && !data.shop
    ? "Here day and night."
    : undefined}
  {rows}
  {first}
  start={data.shop}
  names={data.names}
  insides={data.insides}
  worldMap={data.worldMap}
  {top}
  below={data.sayings.length > 0 ? below : undefined}
>
  {#snippet children(tie)}
    {#if sells}
      <Part id="shop" title={titles.shop}>
        {@const at =
          data.homes.find(({ id }) => id === data.shop) ??
          data.usual.find(({ spots }) => spots.length > 0)}
        {#if at && tie.isReady && tie.has(at.id)}
          {@const { id } = at}
          <!-- Back from the map, the page looks for this row. -->
          <p class="find" id={id === data.shop ? undefined : id}>
            <button type="button" class="link" onclick={() => tie.show(id)}>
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
      {#if isSmall}
        {@render services()}
        {@render others()}
      {/if}
      {@render dialogue()}
    {:else if isBare}
      {@render stolen()}
    {:else if isPlain}
      {@render day()}
    {:else}
      {@render others()}
      {@render services()}
      {@render dialogue()}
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
