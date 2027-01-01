<script lang="ts">
  import type { PageData } from "../../routes/(full)/people/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { ruleLink, ruleUrl } from "./statlinks.ts";
  import { besideMap, dialogueOf, mapHeight, partOf } from "./balance.ts";
  import Banner from "./Banner.svelte";
  import CastPage from "./CastPage.svelte";
  import Dialogue from "./Dialogue.svelte";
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
  /** So many rows of a list that belongs to one person stand open, such as places and what is in their pockets. */
  const FEW = 6;
  /** A list that would hide only a few is shown whole. */
  const pocketLimit = $derived(data.pockets.length - FEW <= 3 ? data.pockets.length : FEW);
  /** Who does the same at every hour needs no list of them. */
  const hasDay = $derived(data.day.length > 1);
  const hasSchedule = $derived(hasDay || data.schedules.length > 0);
  /** Where they are through the day says more than the one spot where they stand in the files of the game. */
  const first = $derived(
    data.shop ? data.homes : data.day.some(({ spots }) => spots.length > 0) ? data.day : data.usual,
  );
  const shared = $derived(data.schedules.flatMap(({ hours }) => hours));
  const rows = $derived([...data.usual, ...data.homes, ...data.day, ...shared]);
  const them = $derived(data.isMany || !data.gender ? "them" : data.gender === "Male" ? "him" : "her"); // prettier-ignore
  /** The place in which all of the day goes on. */
  const isOnePlace = $derived(hasDay && data.day.every(({ lines }) => lines.every((line) => !line.some(({ href }) => href?.startsWith("/places/"))))); // prettier-ignore
  const sells = $derived(data.stockCount > 0);
  /** The day names its place. Only a home that adds something stands below it. */
  const homes = $derived(
    data.homes.filter(
      ({ lines, href }) => !isOnePlace || lines.length > 0 || href !== data.homes[0]?.href,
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
        text: `Speech and Charisma lower these prices. You also pay less if ${data.isMany ? "they like" : `${data.name} likes`} you, and more if you wear rags. `,
      },
      { text: "More about trading", href: ruleUrl("money") },
      { text: "." },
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
        data.houses.length +
        data.rides.length +
        data.services.length +
        data.losses.length ===
        0 && // prettier-ignore
      (isStanding || homes.length === 0),
  );
  /** The rows of each kind of goods that stand open, with its heading. */
  const shelf = $derived(partOf(data.stock.reduce((sum, { wares }) => sum + Math.min(wares.length, OPEN) + 1, 0))); // prettier-ignore
  const spoken = $derived(dialogueOf(data.talks));
  type Movable = "services" | "others" | "prices" | "stolen";
  const movable = $derived<(readonly [id: Movable, height: number])[]>([
    ["services", partOf(data.rides.length + data.services.length, data.rideNotes.length)],
    [
      "others",
      partOf(data.quests.length) +
        partOf(data.gifts.length) +
        partOf(isStanding ? 0 : Math.min(homes.length, FEW)),
    ],
    ["prices", sells ? partOf(0, prices.length + 1) : 0],
    [
      "stolen",
      partOf(data.pockets.length, data.pockets.length > 0 ? 3 : 0) +
        partOf(0, data.worn.length > 0 ? 2 : 0),
    ],
  ]);
  const sideStart = $derived(
    mapHeight + partOf(hasDay ? data.day.length : shared.length + data.schedules.length),
  );
  /** Many kinds of goods share their column when it would go on for screens beside nothing. */
  const arePaired = $derived(
    data.stock.length > 3 &&
      shelf + spoken > sideStart + movable.reduce((sum, [, height]) => sum + height, 300),
  );
  /** Someone without a schedule has only the map beside the text, which stays in view. */
  const beside = $derived<ReadonlySet<Movable>>(
    sells
      ? besideMap((arePaired ? shelf / 2 : shelf) + spoken, sideStart, movable)
      : new Set(!isPlain && hasSchedule && spoken + movable[0]![1] + movable[1]![1] > sideStart ? ["stolen"] : []), // prettier-ignore
  );
  /** The titles of the parts, which the links to them share. */
  const titles = $derived({
    shop: "For sale",
    dialogue: "Dialogue",
    day: data.schedules.length > 1 ? "Schedules" : "Schedule",
    travel: "Travel",
    services: "Services",
    houses: "House for sale",
    quests: data.quests.length === 1 ? "Quest" : "Quests",
    gifts: "Gifts",
    homes: "Places",
    prices: "Prices",
    pockets: "Pickpocketing",
    carries: data.wearsAll ? "Equipment" : "Belongings",
    sayings: "In books and on items",
  });
  const groupOf: Partial<Record<keyof typeof titles, Movable>> = {
    travel: "services",
    services: "services",
    quests: "others",
    gifts: "others",
    homes: "others",
    prices: "prices",
    pockets: "stolen",
    carries: "stolen",
  };
  /** Those of a trader. Nobody else has enough of them to need links. */
  const parts = $derived.by(() => {
    if (!sells) return [];
    const shown: Record<keyof typeof titles, boolean> = {
      shop: true,
      day: hasSchedule,
      travel: data.rides.length > 0,
      services: data.services.length + data.losses.length > 0,
      houses: data.houses.length > 0,
      quests: data.quests.length > 0,
      gifts: data.gifts.length > 0,
      homes: !isStanding && homes.length > 0,
      prices: true,
      dialogue: data.talks.length > 0,
      pockets: data.pockets.length > 0,
      carries: data.worn.length > 0,
      sayings: data.sayings.length > 0,
    };
    const all = Object.keys(shown) as (keyof typeof titles)[];
    const isBeside = (id: keyof typeof titles) => id === "day" || (groupOf[id] !== undefined && beside.has(groupOf[id])); // prettier-ignore
    // The order in which the two columns hold them.
    const order = [...all.filter((id) => !isBeside(id) && id !== "sayings"), ...all.filter(isBeside), "sayings" as const]; // prettier-ignore
    return order.filter((id) => shown[id]).map((id) => ({ id, title: titles[id] }));
  });
  /** Only what a thief gets from them is left to tell, and it begins beside the map. */
  const isBare = $derived(isPlain && !hasSchedule);
</script>

<Head title={data.name} description={textOf(data.opening)} path="/people/{data.address}" />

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
      {#if note}<p>{note}</p>{/if}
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
    {#each prices as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
    <YourCharacter stats={tradeStats} />
  </Part>
{/snippet}

{#snippet top()}
  <Banner
    name={data.name}
    opening={data.opening}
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
  {:else if data.schedules.length > 0}
    <Part id="day" title={titles.day}>
      {#each data.schedules as { who, hours } (who)}
        <Part title={who} level="h3"><Schedule {hours} /></Part>
      {/each}
    </Part>
  {/if}
{/snippet}
{#snippet services()}
  {#if data.rides.length + data.rideNotes.length > 0}
    <Part id="travel" title={titles.travel}>
      {#each data.rideNotes as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
      <Rows>
        {#each data.rides as { name, href, price, arrival, look } (name)}
          <ListRow
            {name}
            {href}
            {look}
            value={`${price}`}
            unit={money}
            lines={arrival ? [arrival] : []}
          />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if data.services.length + data.losses.length > 0}
    {@const isOne = data.services.length === 1}
    <Part id="services" title={titles.services}>
      <Rows>
        {#each data.services as { title, price, lines } (title)}
          <!-- What ends the only service is about its row. -->
          <ListRow
            name={title}
            value={price}
            unit={money}
            lines={isOne ? [...lines, ...data.losses] : lines}
          />
        {/each}
      </Rows>
      {#if !isOne}{#each data.losses as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}{/if}
    </Part>
  {/if}
{/snippet}
{#snippet others()}
  {#if data.houses.length > 0}
    <Part id="houses" title={titles.houses}>
      {#each data.houses as { needed, wares: list }, at (at)}
        {#each needed as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
        {@render wares(list)}
      {/each}
    </Part>
  {/if}
  {#if data.quests.length > 0}
    <Part id="quests" title={titles.quests}>
      <Rows>
        {#each data.quests as { name, href, look, lines } (name)}
          <ListRow {name} {href} {look} {lines} />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if data.gifts.length > 0}
    <Part id="gifts" title={titles.gifts}>
      {#each data.gifts as { needed, wares: list } (needed)}
        {#if needed}<p>{needed}</p>{/if}
        {@render wares(list)}
      {/each}
    </Part>
  {/if}
  {#if !isStanding && homes.length > 0}
    <Part id="homes" title={titles.homes}>
      {#each data.homeNotes as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
      <Homes {homes} most={FEW} />
    </Part>
  {/if}
{/snippet}
{#snippet stolen()}
  {#if data.pockets.length > 0}
    <Part id="pockets" title={titles.pockets}>
      <p>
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
      {@render wares(data.pockets.slice(0, pocketLimit))}
      {#if data.pockets.length > pocketLimit}
        <More title="{data.pockets.length - pocketLimit} more">
          {@render wares(data.pockets.slice(pocketLimit))}
        </More>
      {/if}
      <YourCharacter stats={pocketStats} />
    </Part>
  {/if}
  {#if data.worn.length > 0}
    <Part id="carries" title={titles.carries}>
      <p>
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

{#snippet moved(id: Movable)}
  {#if id === "services"}{@render services()}
  {:else if id === "others"}{@render others()}
  {:else if id === "prices"}{@render terms()}
  {:else}{@render stolen()}{/if}
{/snippet}
<!-- A trader is first of all a shop. What else there is to them fills both columns evenly. -->
{#snippet side()}
  {@render day()}
  {#each beside as id (id)}{@render moved(id)}{/each}
{/snippet}

<CastPage
  {parts}
  name={data.name}
  under={hasDay ? line : undefined}
  rest={!sells && !isBare && !beside.has("stolen") && data.pockets.length + data.worn.length > 0
    ? stolen
    : undefined}
  side={sells || (hasSchedule && !isPlain) ? side : undefined}
  still={data.still}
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
        {#each data.shopNotes as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
        {#each [...(data.closed ? [data.closed] : []), ...(isAlways ? [`${ALWAYS}.`] : [])] as note (note)}
          <p>{note}</p>
        {/each}
        <!-- Many kinds of goods share the column, or it would go on for screens beside nothing. -->
        <div class="shelves" class:paired={arePaired}>{@render shelves(data.stock)}</div>
      </Part>
      {#each movable as [id] (id)}
        {#if id !== "stolen" && !beside.has(id)}{@render moved(id)}{/if}
      {/each}
      {@render dialogue()}
      {#if !beside.has("stolen")}{@render stolen()}{/if}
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
  /* Beside the text, the map is in view already. */
  @media (min-width: 62.01rem) {
    .paired {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-5);
      align-items: start;
    }
    .paired > :global(section.h3) {
      margin-top: 0;
    }
    .find {
      display: none;
    }
  }
</style>
