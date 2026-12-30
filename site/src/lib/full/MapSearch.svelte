<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "./Icon.svelte";
  import KindIcon from "./KindIcon.svelte";
  import { enchantmentsPath } from "./enchantments.ts";
  import type { Wish } from "./mapaddress.ts";
  import { kinds, marksOf, slug, type Inside, type Mark } from "./marks.ts";
  import { spotName } from "./words.ts";
  import { markWords } from "./searchlists.ts";
  import { FEW, searcher, type Entry, type SearchIndex } from "./search.ts";

  interface Props {
    /** All marks of the world, once they are there. */
    marks: Mark[];
    /** The regions of the world, which have a name on the ground and no mark. */
    regions: readonly string[];
    insides: Inside[] | undefined;
    /** Asks for the marks that the page doesn't hold yet. */
    load: () => Promise<void>;
    onpick: (wish: Wish) => void;
  }
  const { marks, regions, insides, load, onpick }: Props = $props();

  let field: HTMLInputElement;
  let list = $state<HTMLElement>();
  let query = $state("");
  let at = $state(0);
  let isOpen = $state(false);
  let failed = $state(false);
  let index = $state.raw<SearchIndex>();
  let loading = false;

  // The reader may be typing already when the scripts run.
  onMount(() => {
    if (document.activeElement === field) void prepare();
  });

  async function prepare() {
    isOpen = true;
    if (index || loading) return;
    loading = true;
    failed = false;
    try {
      const [answer] = await Promise.all([fetch("/search.json"), load()]);
      if (!answer.ok) throw new Error(`search.json: ${answer.status}`);
      index = (await answer.json()) as SearchIndex;
    } catch (error) {
      console.error(error);
      failed = true;
    }
    loading = false;
  }

  const REGION = "Region";
  /** The items of the site's search, and every name on each map once for each kind. */
  const find = $derived.by(() => {
    if (!index) return undefined;
    const types = [...index.kinds, ...kinds.map(({ one }) => one), REGION];
    // A list of items has no marks of its own.
    const items = index.entries.filter(([url]) => /^\/items\/[^/]+$/.test(url ?? "") && url !== enchantmentsPath); // prettier-ignore
    const pages = new Map(index.entries.map((entry) => [entry[0], entry]));
    /** The search of the item shows these, with every other way to get it. */
    const isItem = ({ row }: Mark) => /^(?:finds|plants)$/.test(row.kind) && pages.has(row.href ?? null); // prettier-ignore
    // Whoever has a quest and a shop stands there once for each quest and once for themselves.
    const sameOf = ({ row }: Mark) =>
      row.kind === "quests" || !row.href ? `${row.kind}/${row.id ?? slug(row.name)}` : row.href;
    const order = new Map(kinds.map(({ id }, at) => [id, at]));
    /** The address of an entry is `#`, its wish and the interior, if it is in one. */
    const entriesOf = (all: readonly Mark[], within?: Inside) =>
      [
        ...Map.groupBy(
          all.filter((mark) => !isItem(mark)),
          sameOf,
        ).values(),
      ].map((some): Entry => {
        const first = Math.min(...some.map(({ row }) => order.get(row.kind)!));
        const same = some.filter(({ row }) => order.get(row.kind) === first) as [Mark, ...Mark[]];
        const [{ row }] = same;
        const place = within
          ? within.name
          : same.length > 1
            ? `${same.length} places`
            : row.where === row.name
              ? ""
              : row.where;
        const words = [
          ...new Set(some.map(({ row }) => markWords[row.kind])),
          pages.get(row.href ?? null)?.[6],
        ];
        return [
          `#${row.kind}/${row.id ?? slug(row.name)}#${within?.address ?? ""}`,
          // The place behind it has an entry of its own.
          row.type === "Exit" ? `Exit to ${spotName(row.name)}` : row.name,
          typeOf(row.kind),
          -1,
          place,
          [],
          words.filter(Boolean).join(" "),
        ];
      });
    const typeOf = (kind: string) => types.indexOf(kinds.find(({ id }) => id === kind)!.one);
    const open = new Set(insides?.map(({ address }) => address));
    const names = [
      ...regions.map((name): Entry => [`#region/${name}#`, name, types.indexOf(REGION), -1, "", [], "region"]), // prettier-ignore
      ...entriesOf(marks.filter(({ row }) => row.kind !== "interiors" || !open.has(row.id!))),
      ...(insides ?? []).map((inside): Entry => [
        `#interiors/${inside.address}#${inside.address}`,
        inside.name,
        typeOf("interiors"),
        -1,
        inside.where,
        [],
        markWords["interiors"]!,
      ]),
      ...(insides ?? []).flatMap((inside) => entriesOf(marksOf(inside.rows), inside)),
    ];
    return searcher({ ...index, kinds: types, entries: [...items, ...names] });
  });
  const found = $derived(isOpen ? (find?.(query, Infinity) ?? []) : []);
  /** Whether the reader wants to see everything that fits, and not only the best. */
  let isWhole = $state(false);
  const results = $derived(isWhole ? found : found.slice(0, FEW));

  function pick(url: string | null) {
    if (!url) return;
    isOpen = false;
    query = "";
    field.blur();
    const [, marks, within] = url.split("#");
    if (!url.startsWith("#")) onpick({ item: url.replace(/^\/items\//, "").replace(/#.*$/, "") });
    else if (marks!.startsWith("region/")) onpick({ region: marks!.slice("region/".length) });
    else if (within && marks === `interiors/${within}`) onpick({ inside: within });
    else onpick({ marks: marks!, ...(within ? { within } : {}) });
  }
  function keys(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && results.length > 0) {
      event.preventDefault();
      at = (at + step + results.length) % results.length;
      list?.children[at]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      query = "";
      isOpen = false;
      field.blur();
    } else if (event.key === "Enter") {
      event.preventDefault();
      pick(results[at]?.url ?? null);
    }
  }
</script>

<div
  class="search"
  onfocusout={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) isOpen = false;
  }}
>
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M15 15l6 6" />
  </svg>
  <input
    type="search"
    role="combobox"
    aria-label="Search the map"
    aria-expanded={results.length > 0}
    aria-controls="map-results"
    aria-autocomplete="list"
    aria-activedescendant={results.length > 0 ? `map-result-${at}` : undefined}
    id="map-search"
    placeholder="Search the map"
    autocomplete="off"
    autocapitalize="off"
    spellcheck="false"
    enterkeyhint="search"
    bind:this={field}
    bind:value={query}
    onfocus={prepare}
    oninput={() => ((at = 0), (isOpen = true), (isWhole = false))}
    onkeydown={keys}
  />
  <div class="results" hidden={results.length === 0}>
    <ul id="map-results" role="listbox" aria-label="Results" bind:this={list}>
      {#each results as { url, name, kind, icon, place }, number (number)}
        {@const mark = url?.startsWith("#") ? url.slice(1).split("/")[0] : undefined}
        <!-- The field keeps the focus and has the keys. -->
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <li
          id="map-result-{number}"
          role="option"
          aria-selected={number === at}
          onpointerdown={(event) => event.preventDefault()}
          onpointermove={() => (at = number)}
          onclick={() => pick(url)}
        >
          <span class="icon">
            {#if mark}<KindIcon id={mark === "region" ? "places" : mark} />{:else}<Icon
                look={icon ?? undefined}
                size={32}
              />{/if}
          </span>
          <span>
            <strong>{name}</strong><small>{[kind, place].filter(Boolean).join(", ")}</small>
          </span>
        </li>
      {/each}
    </ul>
    {#if found.length > results.length}
      <!-- The field keeps the focus and has the keys. -->
      <button
        type="button"
        class="link"
        onpointerdown={(event) => event.preventDefault()}
        onclick={() => (isWhole = true)}
      >
        Show all {found.length} results
      </button>
    {/if}
  </div>
  {#if isOpen && query.trim() && (failed || (find && results.length === 0))}
    <p role="status">{failed ? "The search didn't load." : "No results."}</p>
  {/if}
</div>

<style>
  .search {
    position: relative;
    flex: none;
    width: 17rem;
  }
  svg {
    position: absolute;
    top: 0.75rem;
    left: 0.875rem;
    width: 1.25rem;
    height: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.7;
    pointer-events: none;
  }
  input {
    width: 100%;
    height: 2.75rem;
    padding: 0 var(--space-2) 0 var(--space-5);
    border: 1px solid var(--line-control);
    border-radius: 0;
    background: var(--ground-deep);
    color: var(--ink);
    font: inherit;
    font-size: var(--text-small);
  }
  input::placeholder {
    color: var(--ink-soft);
    opacity: 1;
  }
  .results,
  p {
    position: absolute;
    inset: calc(100% + 0.25rem) auto auto 0;
    z-index: 5;
    width: 100%;
    max-height: min(27rem, 60svh);
    margin: 0;
    padding: var(--space-0);
    overflow-y: auto;
    background: var(--panel);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .link {
    margin-left: var(--space-2);
  }
  p {
    padding: var(--space-2) var(--space-3);
  }
  li {
    display: grid;
    /* A picture of an item is 48 px wide. */
    grid-template-columns: 3rem 1fr;
    align-items: center;
    gap: var(--space-2);
    min-height: 3.25rem;
    margin-block: 1px;
    padding: var(--space-2) var(--space-2);
    clip-path: var(--chipped);
    line-height: 1.2;
    cursor: pointer;
  }
  li[aria-selected="true"] {
    background: var(--lit);
  }
  .icon {
    display: grid;
    place-items: center;
  }
  small {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>
