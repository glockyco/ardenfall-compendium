<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import { byName, filtered, type Card, type Shelf } from "./castlist.ts";
  import Cards from "./Cards.svelte";
  import Chips from "./Chips.svelte";
  import Filters from "./Filters.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Title from "./Title.svelte";

  interface Props {
    title: string;
    shelves: readonly Shelf[];
    /** Such as `creature` and `creatures`. The second is also the id of their mark on the map. */
    noun: [one: string, many: string];
    /** Whether the buttons above the list choose a shelf. Else they lead to it. */
    isPicked?: boolean;
    /** Whether someone can stand on several shelves. The whole list then has everyone once, without shelves. */
    isMixed?: boolean;
    /** What stands below the title. */
    children?: Snippet;
  }
  const { title, shelves, noun, isPicked = false, isMixed = false, children }: Props = $props();

  /** So few that a reader sees all of them at once, without filters. Several regions of places always tell something. */
  const FEW = 24;

  let typed = $state("");
  let place = $state("");
  /** The id of the shelf that a reader chose. */
  let picked = $state("");
  /** Without scripts the page shows everyone and no controls. */
  let ready = $state(false);

  const cards = $derived(shelves.flatMap((shelf) => shelf.cards));
  /** Everyone once, as on their first shelf. */
  const everyone = $derived(
    [...new Map(cards.toReversed().map((card) => [card.href, card])).values()].toSorted(byName),
  );
  const isFew = $derived((isPicked || shelves.length === 1) && everyone.length <= FEW);
  const places = $derived([...new Set(cards.flatMap((card) => card.places))].sort((a, b) => a.localeCompare(b, "en"))); // prettier-ignore
  const own = $derived(shelves.find(({ id }) => id === picked));
  const whole = $derived(isMixed ? [{ id: "all", title: "", cards: everyone }] : shelves);
  const shown = $derived(filtered(own ? [{ ...own, title: "" }] : whole, { typed, place }));
  /** A card without a picture shows the mark of its kind. */
  const drawn = (cards: readonly Card[]) => cards.map((card) => ({ kind: noun[1], ...card }));
  const isFiltered = $derived(Boolean(typed || place));
  const count = $derived(shown.flatMap((shelf) => shelf.cards).length);
  /** The number helps to choose what the list shows. A link to a shelf further down needs none. */
  const chips = $derived([
    ...(isPicked
      ? [{ href: "?", title: "All", count: everyone.length, isCurrent: picked === "" }]
      : []),
    ...shelves.flatMap(({ id, title: name, cards: { length } }) =>
      name === null
        ? []
        : [
            {
              href: isPicked ? `?show=${id}` : `#${id}`,
              title: name,
              ...(isPicked ? { count: length } : {}),
              isCurrent: id === picked,
            },
          ],
    ),
  ]);
  const pick = (href: string) => (picked = new URLSearchParams(href).get("show") ?? "");

  onMount(() => {
    const address = new URLSearchParams(location.search);
    typed = address.get("q") ?? "";
    place = places.find((each) => each === address.get("place")) ?? "";
    picked =
      shelves.find(({ id, title: name }) => isPicked && name !== null && id === address.get("show"))
        ?.id ?? "";
    ready = true;
  });
  $effect(() => {
    if (!ready) return;
    const query = new URLSearchParams(Object.entries({ q: typed, place, show: picked }).filter(([, value]) => value)); // prettier-ignore
    const search = query.size > 0 ? `?${query}` : "";
    if (search !== location.search)
      history.replaceState(history.state, "", location.pathname + search + location.hash);
  });
  function clear() {
    typed = place = "";
  }
</script>

<Page>
  <Title name={title} />
  {@render children?.()}
  {#if isFew && !isMixed}
    <div class="everyone"><Cards items={drawn(everyone)} heading="h2" isSlim={isPicked} /></div>
  {:else}
    <div class:for-scripts={isPicked && !ready}>
      <Chips
        label={isPicked ? `Kinds of ${noun[1]}` : "On this page"}
        {chips}
        onPick={isPicked ? pick : undefined}
      />
    </div>
    {#if !isFew}
      <Filters label="Filter {title}" isReady={ready}>
        <label class="typed">
          <span>Name</span>
          <input type="search" bind:value={typed} autocomplete="off" spellcheck="false" />
        </label>
        {#if places.length > 0}
          <label>
            <span>Place</span>
            <select bind:value={place}>
              <option value="">Any</option>
              {#each places as each (each)}<option>{each}</option>{/each}
            </select>
          </label>
        {/if}
      </Filters>
    {/if}
    <p class="count" role="status">
      {#if isFiltered}
        {count === 0 ? "No matches" : `${count} ${noun[count === 1 ? 0 : 1]}`}
        <button type="button" class="link" onclick={clear}>Clear filters</button>
      {/if}
    </p>
    {#each shown as { id, title: name, href, cards: some } (id)}
      {#if name}
        <Part {id} title={name} {href}><Cards items={drawn(some)} isSlim={isPicked} /></Part>
      {:else}
        <div class="everyone"><Cards items={drawn(some)} heading="h2" isSlim={isPicked} /></div>
      {/if}
    {/each}
  {/if}
</Page>

<style>
  .everyone {
    margin-top: var(--space-4);
  }
  .count:not(:empty) {
    margin-top: var(--space-2);
    color: var(--ink-soft);
  }
  .link {
    margin-left: var(--space-2);
  }
</style>
