<script lang="ts">
  import { onMount, tick } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import type { PageData } from "../../routes/(full)/items/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Chips from "#lib/full/Chips.svelte";
  import Facts from "#lib/full/Facts.svelte";
  import Front from "#lib/full/Front.svelte";
  import ListRow from "#lib/full/ListRow.svelte";
  import More from "#lib/full/More.svelte";
  import Page from "#lib/full/Page.svelte";
  import PlaceMap from "#lib/full/PlaceMap.svelte";
  import Part from "#lib/full/Part.svelte";
  import Recipe from "#lib/full/Recipe.svelte";
  import Rows from "#lib/full/Rows.svelte";
  import SourceList from "#lib/full/SourceList.svelte";
  import Title from "#lib/full/Title.svelte";
  import { bookPictureUrl, iconUrl } from "#lib/full/pictures.ts";
  import { kindOf, listUrl } from "#lib/full/kinds.ts";
  import { idOf } from "#lib/full/sources.ts";
  import { toMap } from "#lib/full/mapover.ts";

  const { data }: { data: PageData } = $props();
  const item = $derived(data.item);
  const many = $derived(item.versions.length > 1);
  const called = $derived(item.addition ? `${item.name} (${item.addition})` : item.name);
  const ids = $derived(item.versions.map(idOf));

  // The address names a version, also when a link on the same page or the search changes it.
  const asked = $derived(ids.indexOf(page.url.hash.slice(1)));
  let ready = $state(false);
  onMount(() => (ready = true));
  const now = $derived(ready && asked >= 0 ? asked : data.first);
  const version = $derived(item.versions[now]!);

  let map = $state<PlaceMap>();
  let isLost = $state(false);
  let chosen = $state<string>();
  /** The map shows what is unconfirmed only when the list does. */
  let hasDoubts = $state(false);
  const sure = $derived(version.sources.groups.flatMap(({ rows }) => rows));
  const marked = $derived(
    [...sure, ...(hasDoubts ? version.sources.unsure.rows : [])].filter(
      ({ spots }) => spots.length > 0,
    ),
  );

  /** Another version is no step for the way back, and the page stays where it is. */
  // eslint-disable-next-line svelte/no-navigation-without-resolve -- the page stays the same
  const pick = (href: string) => void goto(href, { replace: true, reset: false });
  // What the map shows belongs to one version.
  $effect(() => {
    void version;
    chosen = undefined;
  });

  async function show(id: string) {
    const row = marked.find((each) => each.id === id)!;
    chosen = chosen === id ? undefined : id;
    if (!chosen) return;
    await toMap();
    map?.go(row);
  }
  /** Someone chose a mark on the map. Its row can lie in a fold. */
  async function toRow(id: string | undefined) {
    chosen = id;
    const row = id && document.getElementById(id);
    if (!row) return;
    const fold = row.closest("details");
    if (fold) fold.open = true;
    await tick();
    row.querySelector("button")?.focus({ preventScroll: true });
    row.scrollIntoView({ block: "center" });
  }

  const versions = $derived(
    item.versions.map(({ label, name }, at) => ({
      title: label ?? name,
      isCurrent: now === at,
      href: `#${ids[at]}`,
    })),
  );
  const isEven = $derived(versions.some(({ title }) => title.length > 14));
  /** Each recipe once. The strengths of a potion come from the same one. */
  const recipes = $derived([
    ...new Map(
      item.versions.flatMap(({ recipes: own }) => own.map((each) => [each.facts.name, each])),
    ).values(),
  ]);
  const hasSources = $derived(
    item.versions.some(({ sources, withoutSource }) => sources.groups.length > 0 || withoutSource),
  );
  /** So many letters of a book stand open, because the first page often holds only the title. */
  const SAMPLE = 200;
  function opened(pages: readonly string[]) {
    let letters = 0;
    const last = pages.findIndex((text) => (letters += text.length) >= SAMPLE);
    return last < 0 ? pages.length : last + 1;
  }
  const uses = $derived(item.uses);
  const used = $derived(uses.ingredientOf.length + uses.opens.length + uses.quests.length > 0);
</script>

<Head
  title={titled(called)}
  description="{called} in {game}: what it does, what it costs and every place to get it."
  path="/items/{item.address}"
/>

{#snippet sourceMap()}
  <PlaceMap
    bind:this={map}
    bind:isLost
    rows={marked}
    first={sure}
    name={called}
    centre={undefined}
    chosen={marked.find(({ id }) => id === chosen)}
    names={data.names}
    whole="Show every source"
    worldMap="/map?item={item.address}"
    onPick={toRow}
  />
{/snippet}

<!-- Without scripts all versions stand on the page, each with its name. With them, one shows at a time. -->
<Front
  picture={data.render}
  icon={item.icon ? iconUrl(item.icon) : undefined}
  alt={data.render ? called : ""}
>
  {#snippet title()}
    <Title name={called}>
      {#snippet kind()}<a href={listUrl(kindOf(item.type))}>{item.type}</a>{/snippet}
    </Title>
  {/snippet}
  {#if many}<Chips label="Versions" chips={versions} {isEven} onPick={pick} />{/if}
  {#each item.versions as each, at (at)}
    <div class="version" class:other={at !== now} id={ids[at]}>
      {#if many}<h2 class="name">{each.name}</h2>{/if}
      <Facts facts={each.facts} type={item.type} />
      {#if each.facts.book?.raises}
        {@const { name, by } = each.facts.book.raises}
        <p class="raises">Raises {name} by {by} the first time you read it to the end.</p>
      {/if}
    </div>
  {/each}
</Front>

{#if hasSources}
  <Page
    map={sure.some(({ spots }) => spots.length > 0) ? sourceMap : undefined}
    label="Where to find {called}"
    chosen={marked.find(({ id }) => id === chosen)}
    heading="Where to get it"
    isSplit
  >
    {#each item.versions as each, at (at)}
      <div class="where" class:other={at !== now}>
        {#if many}<h3 class="name">{each.name}</h3>{/if}
        <SourceList
          sources={each.sources}
          chosen={at === now ? chosen : undefined}
          onShow={ready && at === now && !isLost ? show : undefined}
          bind:hasDoubts
        />
        {#if each.withoutSource}<p>{each.withoutSource}</p>{/if}
      </div>
    {/each}
  </Page>
{/if}

<div class="wide">
  {#each recipes as { facts, learned } (facts.name)}
    <div class="recipe" class:other={!version.recipes.some((own) => own.facts.name === facts.name)}>
      <Part title="Recipe"><Recipe recipe={facts} icons={data.icons} {learned} /></Part>
    </div>
  {/each}
  {#each item.versions as { facts } (facts)}
    {#if facts.teaches}
      <Part title="Teaches {facts.teaches.name}">
        <Recipe recipe={facts.teaches} icons={data.icons} />
      </Part>
    {/if}
    {#if facts.book}
      {@const { pages } = facts.book}
      {@const open = opened(pages)}
      <Part title="Text">
        <div class="book">
          {#if facts.book.pictureSha256}
            <img
              src={bookPictureUrl(facts.book.pictureSha256)}
              alt="A drawing in the book"
              loading="lazy"
            />
          {/if}
          {#each pages.slice(0, open) as text, at (at)}<p>{text}</p>{/each}
          {#if pages.length > open}
            <More title="{pages.length - open} more {pages.length - open === 1 ? 'page' : 'pages'}">
              {#each pages.slice(open) as text, at (at)}<p>{text}</p>{/each}
            </More>
          {/if}
        </div>
      </Part>
    {/if}
  {/each}
  {#if used}
    <Part title="Used for">
      <Rows>
        {#each uses.opens as { name, place, unconfirmed }, at (at)}
          <ListRow
            name="Opens the {name}"
            lines={[
              [{ text: place.name, href: `/places/${place.address}` }],
              ...(unconfirmed ? [[{ text: `Unconfirmed. ${unconfirmed}` }]] : []),
            ]}
          />
        {/each}
        {#each uses.quests as { quest, href, text }, at (at)}
          {#if quest}<ListRow name={quest} {href} lines={[[{ text }]]} />{/if}
        {/each}
        {#each uses.ingredientOf as { recipe, count, as }, at (at)}
          <ListRow
            name={recipe.name}
            href={recipe.address ? `/items/${recipe.address}` : undefined}
            icon={(recipe.address && data.icons[recipe.address]) ?? ""}
            lines={[
              [
                {
                  text: `Uses ${count}${as ? `, for ${count === 1 ? "its" : "their"} ${as} property` : ""}`,
                },
              ],
            ]}
          />
        {/each}
      </Rows>
      {#each uses.quests as { quest, text }, at (at)}{#if !quest}<p>{text}</p>{/if}{/each}
    </Part>
  {/if}
</div>

<style>
  .version {
    margin-top: var(--space-4);
  }
  .name {
    margin-bottom: var(--space-2);
    font: 700 var(--title-3) / 1.1 var(--display);
  }
  @media (scripting: enabled) {
    :global(html:not(.scriptless)) .name,
    :global(html:not(.scriptless)) .other {
      display: none;
    }
  }
  .where > .name + :global(section) {
    margin-top: 0;
  }
  .recipe:not(:first-child) {
    margin-top: var(--space-part);
  }
  .raises {
    margin-top: var(--space-3);
  }
  .wide {
    padding: 0 var(--sides) var(--space-6);
  }
  .book {
    max-width: 40rem;
  }
  .book p {
    margin-bottom: var(--space-3);
    white-space: pre-line;
  }
</style>
