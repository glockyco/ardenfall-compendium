<script lang="ts">
  import { placeInText } from "./words.ts";
  import { onMount, type Snippet } from "svelte";
  import { filtered, type Card, type CastData, type Shelf } from "./castlist.ts";
  import Cards from "./Cards.svelte";
  import CastRows from "./CastRows.svelte";
  import Chips from "./Chips.svelte";
  import Filters from "./Filters.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import { viewOf } from "./photos.ts";
  import Title from "./Title.svelte";

  interface Props {
    title: string;
    shelves: readonly Shelf[];
    /** The choices above the list. Without them, links there lead to the shelves. */
    kinds?: CastData["kinds"];
    /** The regions and places of the filter. */
    regions?: CastData["regions"];
    /** Such as `creature` and `creatures`. The second is also the id of their mark on the map. */
    noun: [one: string, many: string];
    /** Whether each has a row with several facts instead of a card. */
    isRows?: boolean;
    /** What stands below the title. */
    children?: Snippet;
    /** A part below the list. */
    last?: { id: string; title: string; content: Snippet } | undefined;
  }
  const {
    title,
    shelves,
    kinds = [],
    regions = [],
    noun,
    isRows = false,
    children,
    last,
  }: Props = $props();

  /** So few that a reader sees all of them at once, without filters. Several regions of places always tell something. */
  const FEW = 24;

  let typed = $state("");
  /** The address of the place or region that a reader chose. */
  let place = $state("");
  /** The id of the choice above the list. */
  let kind = $state("");
  /** Without scripts the page shows everyone and no controls. */
  let ready = $state(false);

  const cards = $derived(shelves.flatMap((shelf) => shelf.cards));
  const isPicked = $derived(kinds.length > 0);
  const isFew = $derived((isPicked || shelves.length === 1) && cards.length <= FEW);
  const shown = $derived(filtered(shelves, { typed, place, kind }));
  /** A card without a picture shows the mark of its kind. */
  const drawn = (some: readonly Card[]) => some.map((card) => ({ kind: noun[1], ...card }));
  /** Two shelves with a single place share a line, where each would stretch its picture over all of it. */
  const lines = $derived.by(() => {
    const all: Shelf[][] = [];
    const isSmall = ({ cards, picture }: Shelf) => !isRows && !isPicked && !picture && cards.length === 1; // prettier-ignore
    for (const one of shown) {
      const last = all.at(-1);
      if (last?.length === 1 && isSmall(last[0]!) && isSmall(one)) last.push(one);
      else all.push([one]);
    }
    return all;
  });
  const isFiltered = $derived(Boolean(typed || place));
  const counted = (count: number) => `${count} ${noun[count === 1 ? 0 : 1]}`;
  const found = $derived(shown.reduce((sum, shelf) => sum + shelf.cards.length, 0));
  /** The number helps to choose what the list shows. A link to a shelf further down needs none. */
  const chips = $derived(
    isPicked
      ? [
          { href: "?", title: "All", count: cards.length, isCurrent: kind === "" },
          ...kinds.map((each) => ({
            href: `?show=${each.id}`,
            title: each.title,
            count: cards.filter((card) => each.id in (card.kinds ?? {})).length,
            isCurrent: each.id === kind,
          })),
        ]
      : [...shelves, ...(last ? [last] : [])].map(({ id, title: name }) => ({
          href: `#${id}`,
          title: name,
        })),
  );
  const pick = (href: string) => (kind = new URLSearchParams(href).get("show") ?? "");

  onMount(() => {
    const address = new URLSearchParams(location.search);
    typed = address.get("q") ?? "";
    const wanted = address.get("place");
    const all = regions.flatMap((region) => [region, ...region.places]);
    // An older address holds the name.
    place = all.find((each) => each.address === wanted || each.name === wanted)?.address ?? "";
    kind = kinds.find(({ id }) => id === address.get("show"))?.id ?? "";
    ready = true;
  });
  $effect(() => {
    if (!ready) return;
    const query = new URLSearchParams(Object.entries({ q: typed, place, show: kind }).filter(([, value]) => value)); // prettier-ignore
    const search = query.size > 0 ? `?${query}` : "";
    if (search !== location.search)
      history.replaceState(history.state, "", location.pathname + search + location.hash);
  });
  function clear() {
    typed = place = "";
  }
</script>

{#snippet list(some: readonly Card[], name: string, heading: "h2" | "h3")}
  {#if isRows}<CastRows cards={some} {name} isWhole={typed.trim() !== ""} />
  {:else}<Cards items={drawn(some)} {heading} isSlim={isPicked} />{/if}
{/snippet}

{#snippet shelf({ id, title: name, href, picture, line, cards: some }: Shelf)}
  <Part {id} title={name} {href} {picture} note={picture && counted(some.length)}>
    {#if line}<p class="line">{line}</p>{/if}
    {@render list(some, name, "h3")}
  </Part>
{/snippet}

<Page
  isHeld
  hasJumps={false}
  parts={isFew && !isRows
    ? []
    : [
        ...shown.map(({ id, title: name, picture }) => ({
          id,
          title: name,
          look: viewOf(picture),
        })),
        ...(last ? [last] : []),
      ]}
>
  <Title name={title} />
  {@render children?.()}
  {#if chips.length > 1 && !(isFew && !isRows)}
    <div class:for-scripts={isPicked && !ready}>
      <Chips
        label={isPicked ? `Kinds of ${noun[1]}` : "On this page"}
        {chips}
        onPick={isPicked ? pick : undefined}
      />
    </div>
  {/if}
  {#if !isFew}
    <Filters label="Filter {title}" isReady={ready}>
      <label class="typed">
        <span>Name</span>
        <input type="search" bind:value={typed} autocomplete="off" spellcheck="false" />
      </label>
      {#if regions.length > 0}
        <label class="place">
          <span>Region or place</span>
          <select bind:value={place}>
            <option value="">Any</option>
            {#each regions as { address, name, places } (address)}
              <optgroup label={name}>
                <option value={address}>All of {placeInText(name)}</option>
                {#each places as each (each.address)}
                  <option value={each.address}>{each.name}</option>
                {/each}
              </optgroup>
            {/each}
          </select>
        </label>
      {/if}
    </Filters>
  {/if}
  <p class="count" role="status">
    {#if isFiltered}
      {found === 0 ? "No matches" : counted(found)}
      <button type="button" class="link" onclick={clear}>Clear filters</button>
    {/if}
  </p>
  {#if isFew && !isRows}
    <!-- Beside another part, the cards need a heading of their own, or their names would stand as high as its. -->
    {#if last}<Part id="all" title="All {noun[1]}">{@render list(cards, title, "h3")}</Part>
    {:else}<div class="everyone">{@render list(cards, title, "h2")}</div>{/if}
  {:else}
    {#each lines as line (line[0]!.id)}
      {#if line.length > 1}<div class="groups">
          {#each line as one (one.id)}{@render shelf(one)}{/each}
        </div>
      {:else}{@render shelf(line[0]!)}{/if}
    {/each}
  {/if}
  {#if last}<Part id={last.id} title={last.title}>{@render last.content()}</Part>{/if}
</Page>

<style>
  .everyone {
    margin-top: var(--space-4);
  }
  .count:not(:empty) {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .line {
    margin: 0 0 var(--space-3);
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .groups {
    display: grid;
    /* A heading that is held has room above it. */
    --above: calc(var(--space-part) - var(--space-3));
    gap: var(--above) var(--space-5);
    margin-top: var(--above);
  }
  .groups > :global(section.held:not(:first-child)) {
    margin-top: 0;
  }
  /* A picture of 16 to 9 would be as high as half a window. */
  @media (min-width: 40.01rem) {
    .groups {
      --alone: 3.03;
    }
  }
  @media (min-width: 62.01rem) {
    /* The headings, their lines and the pictures each stand at one height. */
    .groups {
      grid-template: auto auto auto / repeat(2, minmax(0, 1fr));
      row-gap: 0;
    }
    .groups > :global(section) {
      display: grid;
      grid-template-rows: subgrid;
      grid-row: span 3;
    }
    .groups > :global(section > .cards) {
      grid-row: 3;
      margin-top: 0;
    }
    /* Two next to each other can't both be held below the header. */
    .groups > :global(.held > .heading) {
      position: relative;
      top: 0;
    }
    .groups > :global(.held > .heading::after),
    .groups > :global(.held > .heading button) {
      display: none;
    }
  }
  .link {
    margin-left: var(--space-2);
  }
</style>
