<script lang="ts">
  import { onMount, tick } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import type { PageData } from "../../routes/(full)/items/[address]/$types.js";
  import { isHouseKey } from "../../../../pipeline/src/publish/keys.ts";
  import Head from "#lib/components/Head.svelte";
  import { described, hasGuide, titled } from "#lib/build.ts";
  import { rulesPath } from "#lib/site.ts";
  import Compared from "#lib/full/Compared.svelte";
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
  import { toMap } from "#lib/full/mapover.ts";
  import { and } from "#lib/full/words.ts";

  const { data }: { data: PageData } = $props();
  const item = $derived(data.item);
  const many = $derived(item.versions.length > 1);
  const called = $derived(item.addition ? `${item.name} (${item.addition})` : item.name);
  const ids = $derived(item.about.versions.map(({ id }) => id));

  // The address names a version, also when a link on the same page or the search changes it.
  const asked = $derived(ids.indexOf(page.url.hash.slice(1)));
  let ready = $state(false);
  onMount(() => (ready = true));
  const now = $derived(ready && asked >= 0 ? asked : data.first);
  const version = $derived(item.versions[now]!);

  let map = $state<PlaceMap>();
  let isLost = $state(false);
  let chosen = $state<string>();
  /** The folds that are open, by their version. The map shows what the reader sees in the list. */
  const folds = new SvelteSet<string>();
  const keyOf = (at: number) => `${item.address}#${at}`;
  const fold = (key: string, isOpen: boolean) => void (isOpen ? folds.add(key) : folds.delete(key));
  const hasRest = $derived(folds.has(`${keyOf(now)} rest`));
  const hasDoubts = $derived(folds.has(`${keyOf(now)} doubts`));
  const isOnMap = ({ spots }: { spots: readonly unknown[] }) => spots.length > 0;
  const near = $derived(version.sources.rows.filter(isOnMap));
  /** All containers would cover the map. They show when a reader asks for them or when there is nothing else. */
  const first = $derived(near.every(({ isBulk }) => isBulk) ? near : near.filter(({ isBulk }) => !isBulk)); // prettier-ignore
  const marked = $derived([
    ...near.filter((row) => row.id === chosen || (first.includes(row) && !(hasRest && row.isSummed))), // prettier-ignore
    ...(hasRest ? version.sources.rest.flatMap(({ rows }) => rows.filter(isOnMap)) : []),
    ...(hasDoubts ? version.sources.unsure.rows.filter(isOnMap) : []),
  ]);

  /** Another version is no step for the way back. Its sources follow below the table. */
  async function pick(href: string) {
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- the page stays the same
    await goto(href, { replace: true, reset: false });
    await tick();
    document.getElementById("sources")?.scrollIntoView();
  }
  // What the map shows belongs to one version.
  $effect(() => {
    void version;
    chosen = undefined;
  });

  async function show(id: string) {
    chosen = chosen === id ? undefined : id;
    const row = marked.find((each) => each.id === chosen);
    if (!row) return;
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

  /** Each recipe once. The strengths of a potion come from the same one. */
  const recipes = $derived([
    ...new Map(
      item.versions.flatMap(({ recipes: own }) => own.map((each) => [each.facts.name, each])),
    ).values(),
  ]);
  const hasSources = $derived(
    item.versions.some(({ sources, withoutSource }) => sources.rows.length > 0 || withoutSource),
  );
  const lockOf = (name: string) =>
    isHouseKey(item.name) ? "your house" : name === "Door" ? "a door" : `the ${name}`;
  /** So many letters of a book stand open, because the first page often holds only the title. */
  const SAMPLE = 200;
  function opened(pages: readonly string[]) {
    let letters = 0;
    const last = pages.findIndex((text) => (letters += text.length) >= SAMPLE);
    return last < 0 ? pages.length : last + 1;
  }
  const uses = $derived(item.uses);
  const used = $derived(uses.ingredientOf.length + uses.opens.length + uses.quests.length > 0);
  /** What a player asks first of a recipe, a key or a quest item is what it is for. */
  const isForUse = $derived(/^(?:Recipe|Key|Quest item)$/.test(item.type));
  /** The one property that all recipes use it for, so that no row has to say it. */
  const properties = $derived([...new Set(uses.ingredientOf.flatMap(({ as }) => as ?? []))]);
</script>

<Head
  title={titled(called)}
  description={described(`${called} (${item.type}).${item.way ? ` ${item.way}` : ""}`)}
  path="/items/{item.address}"
/>

{#snippet sourceMap()}
  <PlaceMap
    bind:this={map}
    bind:isLost
    rows={marked}
    {first}
    name={called}
    centre={undefined}
    chosen={marked.find(({ id }) => id === chosen)}
    names={data.names}
    whole="Show every source"
    worldMap="/map?item={item.address}"
    onPick={toRow}
  />
{/snippet}

{#snippet teaches()}
  {#each item.versions as { teaches }, at (at)}
    {#if teaches}
      <Part title="Teaches {teaches.name}">
        <Recipe recipe={teaches} looks={data.looks} />
      </Part>
    {/if}
  {/each}
{/snippet}

{#snippet usedFor()}
  {#if used}
    <Part id="uses" title="Used for">
      <Rows>
        {#each uses.opens as { name, place, unconfirmed }, at (at)}
          <ListRow
            name="Opens {lockOf(name)}"
            lines={[
              [{ text: place.name, href: `/places/${place.address}` }],
              ...(unconfirmed ? [[{ text: `Unconfirmed. ${unconfirmed}` }]] : []),
            ]}
          />
        {/each}
        {#each uses.quests as { quest, href, look, text }, at (at)}
          {#if quest}<ListRow name={quest} {href} look={look ?? ""} lines={[[{ text }]]} />{/if}
        {/each}
        {#each uses.ingredientOf as { recipe, count, as }, at (at)}
          <ListRow
            name={recipe.name}
            href={recipe.address ? `/items/${recipe.address}` : undefined}
            look={(recipe.address && data.looks[recipe.address]) ?? ""}
            lines={[
              [
                {
                  text: `Uses ${count}${as && properties.length > 1 ? `, for ${count === 1 ? "its" : "their"} ${as} property` : ""}`,
                },
              ],
            ]}
          />
        {/each}
      </Rows>
      {#each uses.quests as { quest, text }, at (at)}{#if !quest}<p>{text}</p>{/if}{/each}
    </Part>
  {/if}
{/snippet}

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
  <div class="about">
    {#if properties.length > 0}
      <p class="property">
        {properties.length === 1 ? "Property" : "Properties"}: <b>{and(properties)}</b>, used in
        <a href="#uses">
          {uses.ingredientOf.length}
          {uses.ingredientOf.length === 1 ? "recipe" : "recipes"}
        </a>
      </p>
    {/if}
    <Facts about={item.about} />
    {#each item.versions as { raises }, at (at)}
      {#if raises}
        <p class="raises">
          Raises {raises.name} by {raises.by} the first time you read it to the end.
        </p>
      {/if}
    {/each}
    {#if many}
      <div class="versions">
        <Compared
          title="Version"
          list={item.about.versions.map((each) => ({ ...each, href: `#${each.id}` }))}
          chosen={ids[now]}
          onPick={ready ? pick : undefined}
        >
          {#snippet from(id)}<p>
              {item.about.versions.find((each) => each.id === id)!.way}
            </p>{/snippet}
        </Compared>
      </div>
    {/if}
    {#if item.about.notes.length > 0}
      <p class="note">
        {item.about.notes.join(" ")}
        {#if hasGuide && /otion$/.test(item.type)}<a href="{rulesPath}#potions">Potions and food</a>
        {:else if hasGuide && item.about.notes.some((note) => /new character/.test(note))}<a
            href="{rulesPath}#skills"
          >
            Attributes and skills
          </a>{/if}
      </p>
    {/if}
  </div>
</Front>

{#if isForUse && (used || item.versions.some(({ teaches }) => teaches))}
  <div class="wide first">
    {@render teaches()}
    {@render usedFor()}
  </div>
{/if}

<!-- Without scripts the sources of all versions stand on the page. With them, those of one show at a time. -->
{#if hasSources}
  <div id="sources">
    <Page
      map={first.length > 0 ? sourceMap : undefined}
      label="Where to find {called}"
      chosen={marked.find(({ id }) => id === chosen)}
      heading="Where to get it"
      isSplit
    >
      {#each item.versions as each, at (keyOf(at))}
        <div class="where" class:other={at !== now}>
          {#if many}<h3>{each.name}</h3>{/if}
          <SourceList
            sources={each.sources}
            chosen={at === now ? chosen : undefined}
            onShow={ready && at === now && !isLost ? show : undefined}
            onRest={(isOpen) => fold(`${keyOf(at)} rest`, isOpen)}
            onDoubts={(isOpen) => fold(`${keyOf(at)} doubts`, isOpen)}
          />
          {#if each.withoutSource}
            <p>{each.withoutSource}</p>
          {:else if [each.sources, each.sources.unsure, ...each.sources.rest].every(({ rows }) => rows.length === 0)}
            <p>Only the recipe below makes it.</p>
          {/if}
        </div>
      {/each}
    </Page>
  </div>
{/if}

<div class="wide">
  {#each recipes as { facts, learned } (facts.name)}
    <div class="recipe" class:other={!version.recipes.some((own) => own.facts.name === facts.name)}>
      <Part title="Recipe"><Recipe recipe={facts} looks={data.looks} {learned} /></Part>
    </div>
  {/each}
  {#each item.versions as { book }, at (at)}
    {#if book && (book.pages.length > 0 || book.pictureSha256)}
      {@const { pages } = book}
      {@const open = opened(pages)}
      <Part title="Text">
        <div class="book">
          {#if book.pictureSha256}
            <img
              src={bookPictureUrl(book.pictureSha256)}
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
  {#if !isForUse}{@render usedFor()}{/if}
</div>

<style>
  .about {
    container-type: inline-size;
    margin-top: var(--space-4);
  }
  .property {
    margin-bottom: var(--space-3);
    font-size: var(--title-3);
    line-height: 1.3;
  }
  .note {
    max-width: 46rem;
    margin-top: var(--space-3);
    color: var(--ink-soft);
  }
  .versions {
    --from: 34%;
    /* A place and a price are short enough to stand beside the numbers. */
    --beside: 13rem;
    --below: 0;
    margin-top: var(--space-4);
  }
  .versions p {
    font-size: var(--text-small);
  }
  h3 {
    margin-bottom: var(--space-2);
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  @media (scripting: enabled) {
    :global(html:not(.scriptless)) .other {
      display: none;
    }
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
  .wide.first {
    padding-bottom: 0;
  }
  .book {
    max-width: 40rem;
  }
  .book p {
    margin-bottom: var(--space-3);
    white-space: pre-line;
  }
</style>
