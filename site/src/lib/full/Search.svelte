<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "./Icon.svelte";
  import KindIcon from "./KindIcon.svelte";
  import { FEW, grouped, lineOf, searcher, type Result, type SearchIndex } from "./search.ts";
  import MenuRound from "../components/MenuRound.svelte";
  import MenuTiles from "../components/MenuTiles.svelte";
  import type { MenuEntry, MenuParts } from "../menu.ts";
  import { demoRoute, rulesRoute } from "#lib/site.ts";

  /** Everything in the menu, for a reader who has typed nothing yet or found nothing. */
  const { rounds, groups: pages }: { rounds: readonly MenuEntry[]; groups: MenuParts["groups"] } =
    $props();

  let dialog: HTMLDialogElement;
  let list = $state<HTMLElement>();
  let query = $state("");
  let at = $state(0);
  let progress = $state<"idle" | "loading" | "failed">("idle");
  let find = $state.raw<ReturnType<typeof searcher>>();
  /** The mark of a result without a drawing, by the word that says what it is. */
  const markOf = ({ url, kind }: Result) =>
    [rulesRoute, demoRoute].some((page) => url?.startsWith(page))
      ? "quests"
      : ({
          Person: "people",
          Creature: "creatures",
          Interior: "interiors",
          Dungeon: "interiors",
          "List of people": "people",
          "List of creatures": "creatures",
          "List of items": "finds",
          "List of spells": "finds",
          "List of factions": "people",
          "List of quests": "quests",
          Quest: "quests",
        }[kind] ?? "places");
  const close = () => dialog.close();
  const found = $derived(find?.(query, Infinity) ?? []);
  /** Whether the reader wants to see everything that fits, and not only the best. */
  let isWhole = $state(false);
  const groups = $derived.by(() => {
    let from = 0;
    return grouped(found).map((group) => {
      const own = { ...group, from };
      from += group.results.length;
      return own;
    });
  });
  /** In the order in which they stand in the window, which the arrow keys follow. */
  const results = $derived(isWhole ? groups.flatMap((group) => group.results) : found.slice(0, FEW)); // prettier-ignore
  const typed = $derived(query.trim() !== "");

  onMount(() => {
    const early = globalThis.takeEarlyKeys();
    // The browser may have opened the window already.
    if (early || dialog.open) void open(early.slice(1));
  });

  /**
   * Opens the window. The names load now, because most visits never search. The map has a search of its own,
   * which also knows what stands on it.
   */
  async function open(words = "") {
    const own = document.getElementById("map-search") as HTMLInputElement | null;
    if (own) {
      if (dialog.open) {
        words = query;
        dialog.close();
      }
      own.focus();
      if (words) own.value = words;
      if (words) own.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (!dialog.open) {
      // Not when it closes: that event comes late, and would empty what the reader has typed since.
      query = words;
      at = 0;
      isWhole = false;
      dialog.showModal();
    }
    if (find || progress === "loading") return;
    progress = "loading";
    try {
      const response = await fetch("/search.json");
      if (!response.ok) throw new Error(`${response.status}`);
      find = searcher((await response.json()) as SearchIndex);
      progress = "idle";
    } catch {
      progress = "failed";
    }
  }

  /** Any button of the page can open the window. */
  function pressed(event: MouseEvent) {
    if (!(event.target as Element).closest('[command="show-modal"][commandfor="search"]')) return;
    event.preventDefault();
    void open();
  }

  function shortcut(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    // WebKit can leave the focus in the closed window.
    const left = !dialog.open && dialog.contains(target);
    const typing = !left && target.closest("input, select, textarea, dialog");
    const slash = event.key === "/" && !event.ctrlKey && !event.metaKey && !typing;
    const letter = event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey);
    if (!slash && !letter) return;
    event.preventDefault();
    void open();
  }

  /** With a keyboard the field keeps the focus, so that the arrow keys go on. On a phone that would cover the results. */
  function all() {
    at = 0;
    isWhole = true;
    list?.scrollTo({ top: 0 });
    if (matchMedia("(hover: hover)").matches) dialog.querySelector("input")!.focus();
  }
  const optionAt = (index: number) => list?.querySelector<HTMLElement>(`#search-${index}`);
  function keys(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && results.length > 0) {
      event.preventDefault();
      at = (at + step + results.length) % results.length;
      optionAt(at)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Escape") {
      // Some browsers only empty the field.
      event.preventDefault();
      dialog.close();
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = optionAt(at);
      if (option instanceof HTMLAnchorElement) option.click();
    }
  }
</script>

{#snippet option(result: Result, index: number)}
  {@const { url, name, icon } = result}
  <li role="presentation">
    <!-- The field keeps the focus. -->
    <svelte:element
      this={url ? "a" : "div"}
      id="search-{index}"
      role="option"
      aria-selected={index === at}
      aria-disabled={url ? undefined : "true"}
      href={url ?? undefined}
      tabindex="-1"
      class="result"
      onclick={() => url && dialog.close()}
      onpointermove={() => (at = index)}
    >
      <span class="icon">
        {#if icon}<Icon look={icon} size={32} />{:else}<KindIcon id={markOf(result)} />{/if}
      </span>
      <span>
        <strong>{name}</strong><small>{lineOf(result)}</small>
      </span>
    </svelte:element>
  </li>
{/snippet}

<svelte:window onkeydown={shortcut} onclick={pressed} />

<!-- Before the scripts run, the browser itself opens the window. -->
<button
  type="button"
  class="open"
  command="show-modal"
  commandfor="search"
  aria-label="Search"
  title="Search (/)"
>
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M15 15l6 6" />
  </svg>
  <span aria-hidden="true">Search</span><kbd aria-hidden="true">/</kbd>
</button>

<!-- Escape closes it too. -->
<dialog
  bind:this={dialog}
  id="search"
  aria-label="Search"
  onclick={(event) => {
    if (event.target === dialog) dialog.close();
  }}
>
  <div class="box">
    <div class="field">
      <!-- The window opens to type in it. -->
      <!-- svelte-ignore a11y_autofocus -->
      <input
        type="search"
        role="combobox"
        aria-label="Search items, people, places, quests"
        aria-expanded={results.length > 0}
        aria-controls="search-results"
        aria-autocomplete="list"
        aria-activedescendant={results.length > 0 ? `search-${at}` : undefined}
        placeholder="Items, people, places, quests"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        enterkeyhint="go"
        autofocus
        bind:value={query}
        oninput={() => ((at = 0), (isWhole = false))}
        onkeydown={keys}
      />
      <button
        type="button"
        class="close"
        aria-label="Close"
        title="Close (Esc)"
        command="close"
        commandfor="search"
        onclick={() => dialog.close()}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
      </button>
    </div>

    <!-- All results stand by their kinds. The few best ones need no headings. -->
    <div
      id="search-results"
      role="listbox"
      aria-label="Results"
      class="results"
      bind:this={list}
      hidden={!typed}
    >
      {#if isWhole}
        {#each groups as { title, results: own, from } (title)}
          <!-- A list of options may hold no heading, so the group itself has the name. -->
          <p class="kind" aria-hidden="true">{title}</p>
          <ul role="group" aria-label={title}>
            {#each own as result, index (index)}{@render option(result, from + index)}{/each}
          </ul>
        {/each}
      {:else}
        <ul role="presentation">
          {#each results as result, index (index)}{@render option(result, index)}{/each}
        </ul>
      {/if}
    </div>

    {#if found.length > results.length}
      <button type="button" class="again" onclick={all}>
        Show all {found.length} results
      </button>
    {/if}
    <p role="status">
      {#if progress === "failed"}The search didn't load. <button
          type="button"
          class="again"
          onclick={() => void open()}
        >
          Try again
        </button>
      {:else if typed && find && results.length === 0}Nothing found for "{query.trim()}". Try fewer
        words, or the name of a person, a place or an item.
      {:else if typed && !find}Loading.{/if}
    </p>
    {#if !typed || (find && results.length === 0)}
      <nav aria-label="Parts of the site">
        {#if typed}<p class="ways">All parts of the site</p>{/if}
        <ul>
          {#each rounds as entry (entry.href)}
            <li><MenuRound {entry} sizes="6rem" onclick={close} /></li>
          {/each}
        </ul>
        {#each pages as { id, entries } (id)}
          <MenuTiles {entries} sizes="(max-width: 48rem) 50vw, 14rem" onclick={close} />
        {/each}
      </nav>
    {/if}
  </div>
</dialog>

<style>
  button {
    border: 0;
    background: none;
    color: var(--ink);
    cursor: pointer;
  }
  svg {
    width: 1.375rem;
    height: 1.375rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.7;
  }
  .open {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 2.75rem;
    margin: 0 var(--space-0) 0 var(--space-3);
    padding: 0 var(--space-3);
    background: var(--panel-raised);
    clip-path: var(--chipped);
  }
  /* Without scripts there is no search, so the button only keeps its room. */
  :global(.scriptless) .open {
    visibility: hidden;
  }
  @media (scripting: none) {
    .open {
      visibility: hidden;
    }
  }
  .open:hover {
    background: var(--beam);
    color: var(--ink-dark);
  }
  .open:focus-visible {
    outline-offset: -4px;
  }
  kbd {
    margin-left: var(--space-2);
    padding: 0 var(--space-1);
    border: 1px solid currentColor;
    border-radius: 3px;
    font: var(--font-small);
  }
  dialog {
    width: min(50rem, 100vw - 2rem);
    max-width: none;
    max-height: none;
    margin: 6svh auto auto;
    padding: 0;
    border: 0;
    background: var(--panel);
    color: var(--ink);
  }
  dialog::backdrop {
    background: color-mix(in srgb, var(--ground-deep) 80%, transparent);
  }
  .box {
    display: flex;
    flex-direction: column;
    max-height: 84svh;
    padding: var(--space-3);
  }
  .field {
    display: flex;
    gap: var(--space-2);
  }
  input {
    flex: 1;
    min-width: 0;
    min-height: 3.25rem;
    padding: var(--space-0) var(--space-3);
    font: var(--font-text);
  }
  /* The field nearly always has the focus, so its frame itself shows it. */
  input:focus-visible {
    border-color: var(--beam);
    outline: 1px solid var(--beam);
    outline-offset: 0;
  }
  input::placeholder {
    color: var(--ink-soft);
    opacity: 1;
  }
  input::-webkit-search-cancel-button {
    display: none;
  }
  .box > .again {
    min-height: 2.75rem;
    margin-top: var(--space-1);
  }
  .close {
    display: grid;
    flex: none;
    place-items: center;
    width: 3.25rem;
    margin-right: calc(-1 * var(--space-2));
    padding: 0;
  }
  .close:hover {
    color: var(--beam);
  }
  .again {
    color: var(--link);
    text-decoration-line: underline;
  }
  .results {
    min-height: 0;
    margin-top: var(--space-2);
    overflow-y: auto;
  }
  .results[hidden] {
    display: none;
  }
  .kind {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: var(--space-2) var(--space-2) var(--space-1);
    background: var(--panel);
    color: var(--accent);
    font: var(--font-group);
  }
  /* What the keys reach stands below the heading that stays. */
  .result {
    scroll-margin-top: 2.75rem;
  }
  .result {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 3.5rem;
    margin-block: 1px;
    padding: var(--space-2) var(--space-2);
    clip-path: var(--chipped);
    color: var(--ink);
    font: var(--font-name);
    text-decoration: none;
  }
  .result[aria-selected="true"] {
    background: var(--lit);
  }
  .result span:nth-child(2) {
    flex: 1;
    min-width: 0;
  }
  .icon {
    display: grid;
    flex: none;
    place-items: center;
    /* A picture of an item is half as large again as a symbol. */
    width: 48px;
    height: 48px;
  }
  small {
    display: block;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  p:empty {
    display: none;
  }
  p {
    color: var(--ink-soft);
  }
  .ways {
    color: var(--accent);
    font: var(--font-group);
  }
  nav {
    min-height: 0;
    margin-top: var(--space-3);
    overflow-y: auto;
  }
  nav {
    --tile: 5.5rem;
    --round: 4.5rem;
    display: grid;
    gap: var(--space-2);
  }
  nav > ul {
    display: grid;
    grid-auto-columns: 1fr;
    grid-auto-flow: column;
  }
  @media (max-width: 48rem) {
    .open {
      width: 2.75rem;
      margin: 0 0 0 var(--space-2);
      padding: 0;
      justify-content: center;
    }
    .open span,
    kbd {
      display: none;
    }
    nav {
      --tile: 4.5rem;
    }
    dialog {
      width: 100vw;
      margin-top: 0;
    }

    /* The keyboard covers the lower half. */
    .box {
      max-height: 100dvh;
    }
  }
</style>
