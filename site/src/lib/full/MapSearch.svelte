<script lang="ts">
  import Icon from "./Icon.svelte";
  import KindIcon from "./KindIcon.svelte";
  import { kinds, slug, type Mark } from "./marks.ts";
  import { searcher, type Entry, type SearchIndex } from "./search.ts";

  /** What a reader can look for: an item, or marks of one kind with one name. */
  export type Wish = { item: string } | { marks: string };

  interface Props {
    /** All marks, once they are there. */
    marks: Mark[];
    /** Asks for the marks that the page doesn't hold yet. */
    load: () => Promise<void>;
    onpick: (wish: Wish) => void;
  }
  const { marks, load, onpick }: Props = $props();

  let field: HTMLInputElement;
  let list = $state<HTMLElement>();
  let query = $state("");
  let at = $state(0);
  let isOpen = $state(false);
  let failed = $state(false);
  let index = $state.raw<SearchIndex>();
  let loading = false;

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

  /** The items of the site's search, and every name on the map once for each kind. */
  const find = $derived.by(() => {
    if (!index) return undefined;
    const types = [...index.kinds, ...kinds.map(({ title }) => title)];
    const items = index.entries.filter(([url]) => url?.startsWith("/items/"));
    const named = Map.groupBy(marks, ({ row }) => `${row.kind}/${row.id ?? slug(row.name)}`);
    const names = [...named].map(([id, all]): Entry => {
      const [{ row }] = all as [Mark];
      const place =
        all.length > 1 ? `${all.length} spots` : row.where === row.name ? "" : row.where;
      return [
        `#${id}`,
        row.name,
        types.indexOf(kinds.find((kind) => kind.id === row.kind)!.title),
        -1,
        place,
        [],
      ];
    });
    return searcher({ ...index, kinds: types, entries: [...items, ...names] });
  });
  const results = $derived(isOpen ? (find?.(query, 8) ?? []) : []);

  function pick(url: string | null) {
    if (!url) return;
    isOpen = false;
    query = "";
    field.blur();
    onpick(
      url.startsWith("#")
        ? { marks: url.slice(1) }
        : { item: url.replace(/^\/items\//, "").replace(/#.*$/, "") },
    );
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
    oninput={() => ((at = 0), (isOpen = true))}
    onkeydown={keys}
  />
  <ul
    id="map-results"
    role="listbox"
    aria-label="Results"
    bind:this={list}
    hidden={results.length === 0}
  >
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
          {#if mark}<KindIcon id={mark} />{:else}<Icon src={icon ?? undefined} size={32} />{/if}
        </span>
        <span>
          <strong>{name}</strong><small>{[kind, place].filter(Boolean).join(", ")}</small>
        </span>
      </li>
    {/each}
  </ul>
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
    padding: 0 0.75rem 0 2.75rem;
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
  ul,
  p {
    position: absolute;
    inset: calc(100% + 0.25rem) auto auto 0;
    z-index: 5;
    width: 100%;
    max-height: min(27rem, 60svh);
    margin: 0;
    padding: 0.25rem;
    overflow-y: auto;
    background: var(--panel);
    list-style: none;
  }
  p {
    padding: 0.75rem 1rem;
  }
  li {
    display: grid;
    grid-template-columns: 2.25rem 1fr;
    align-items: center;
    gap: 0.625rem;
    min-height: 3.25rem;
    padding: 0.25rem 0.625rem;
    line-height: 1.2;
    cursor: pointer;
  }
  li[aria-selected="true"] {
    background: var(--panel-raised);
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
