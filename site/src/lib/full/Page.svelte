<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import { page } from "$app/state";
  import ChosenRow, { type Chosen } from "./ChosenRow.svelte";

  interface Props {
    /** The map, which stays in view beside the text. */
    map?: Snippet | undefined;
    /** What the map shows, for screen readers. */
    label?: string;
    /** The row that a reader has chosen on the map, by the id of its element. */
    chosen?: Chosen | undefined;
    /** Whether the text keeps to one column when no map stands beside it. */
    isNarrow?: boolean;
    /** Whether the map is as high as the text beside it, because other things follow across the page. */
    isBand?: boolean;
    /** Whether the list takes more room than the map, which shows the whole land with a few marks. */
    isSplit?: boolean;
    /** Whether the list of a split page is a table or has two columns. */
    isTextWide?: boolean;
    /** What goes on below both, across the page. On a phone it follows the text directly. */
    more?: Snippet | undefined;
    /** What stands below the map, beside a long list. The map keeps its height then. */
    beside?: Snippet | undefined;
    /** A heading above both. */
    heading?: string | undefined;
    children: Snippet;
  }
  const {
    map,
    label = "Map",
    chosen,
    isNarrow = false,
    isBand = false,
    isSplit = false,
    isTextWide = false,
    more,
    beside,
    heading,
    children,
  }: Props = $props();

  let aside = $state<HTMLElement>();
  let closer = $state<HTMLButtonElement>();
  const isOver = $derived(Boolean(map && page.state.isMapOver));

  /** While the map lies over the page, nothing else can be reached, and the page keeps its place. */
  $effect(() => {
    if (!isOver || !aside) return;
    const others: HTMLElement[] = [];
    for (let part: Element = aside; part !== document.body; part = part.parentElement!)
      for (const each of part.parentElement!.children)
        if (each !== part && each instanceof HTMLElement && !each.inert) others.push(each);
    for (const each of others) each.inert = true;
    document.documentElement.style.overflow = "hidden";
    closer?.focus({ preventScroll: true });
    return () => {
      for (const each of others) each.inert = false;
      document.documentElement.style.overflow = "";
      void back();
    };
  });
  /** Back to the row that the map shows, which can be another one than the reader came from. */
  async function back() {
    const id = chosen?.id;
    await tick();
    requestAnimationFrame(() => {
      const row = id && document.getElementById(id);
      if (!row) return;
      row.querySelector("button")?.focus({ preventScroll: true });
      row.scrollIntoView({ block: "nearest" });
    });
  }
</script>

<svelte:window onkeydown={(event) => isOver && event.key === "Escape" && history.back()} />

<div
  class="page"
  class:mapped={map}
  class:narrow={isNarrow && !map}
  class:band={isBand}
  class:split={isSplit}
  class:wide={isTextWide}
  class:accompanied={beside}
>
  {#if heading}<h2>{heading}</h2>{/if}
  <div class="text">{@render children()}</div>
  {#if more}<div class="more">{@render more()}</div>{/if}
  {#if map}
    <aside
      bind:this={aside}
      class:over={isOver}
      aria-label={label}
      role={isOver ? "dialog" : undefined}
      aria-modal={isOver ? true : undefined}
    >
      {#if isOver}
        <div class="bar">
          <strong>{label}</strong>
          <button
            type="button"
            bind:this={closer}
            aria-label="Close the map"
            onclick={() => history.back()}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4 16 16M16 4 4 16" /></svg>
          </button>
        </div>
      {/if}
      <div class="map" id="map">{@render map()}</div>
      {#if isOver}<ChosenRow row={chosen} />{/if}
      {#if beside}<div class="beside">{@render beside()}</div>{/if}
    </aside>
  {/if}
</div>

<style>
  .page {
    padding: var(--space-4) var(--sides) var(--space-6);
  }
  .narrow {
    max-width: calc(60rem + 2 * var(--sides));
  }
  .text {
    container-type: inline-size;
  }
  h2 {
    margin-bottom: 1.25rem;
    font-size: var(--title-part);
    line-height: 1;
  }
  .band {
    padding-bottom: var(--space-part);
  }
  .map {
    height: min(85vw, 26rem);
  }
  aside {
    margin-top: var(--space-4);
  }
  /* Short parts below the map, two beside each other where there is room for it. */
  .beside {
    --columns: 1;
    container-type: inline-size;
    margin-top: var(--space-4);
  }
  /* The text begins at the upper edge of the map. */
  .band .text > :global(.opening:first-child),
  .split .text > :global(:first-child) {
    margin-top: -0.35rem;
  }
  @media (min-width: 62.01rem) {
    .mapped {
      display: grid;
      grid-template-columns: minmax(0, 1fr) clamp(20rem, 34%, 27rem);
      column-gap: var(--space-5);
    }
    h2 {
      grid-column: 1 / -1;
    }
    aside {
      min-height: 24rem;
      margin-top: 0;
    }
    /* The map is as high as the text beside it, up to the height of the window, and stays in view. */
    .map {
      position: sticky;
      top: calc(var(--header) + 1rem);
      height: min(100%, 44rem, calc(100svh - var(--header) - 2rem));
    }
    /* The lists take the room that they need, so that a price stays close to its name. The map takes the rest. */
    .split.mapped {
      grid-template-columns: minmax(24rem, 34rem) minmax(0, 1fr);
    }
    .split.mapped.wide {
      grid-template-columns: minmax(27rem, 42rem) minmax(0, 1fr);
    }
    .split aside {
      min-height: 32rem;
    }
    .more {
      grid-area: 3 / 1 / 4 / -1;
      margin-top: var(--space-part);
    }
    .accompanied .map {
      position: static;
      height: 28rem;
    }
    .band.mapped {
      grid-template-columns: minmax(19rem, 1fr) minmax(0, 2fr);
    }
    .band .text {
      /* A row to a line. */
      --columns: 1;
    }
    .band aside {
      min-height: 22.5rem;
    }
    .band .map {
      position: static;
      height: 100%;
    }
  }
  /* On a phone, over the whole page. */
  aside.over {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    min-height: 0;
    margin: 0;
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--ground);
  }
  .over .beside {
    display: none;
  }
  .over .map {
    position: static;
    flex: 1;
    height: auto;
    min-height: 0;
  }
  .over :global(figcaption) {
    padding: 0.5rem var(--gutter) 0.75rem;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: var(--header);
    padding: 0 calc(var(--gutter) - 0.75rem) 0 var(--gutter);
    background: var(--ground-deep);
  }
  strong {
    overflow: hidden;
    font: 700 var(--title-4) / 1.2 var(--display);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .bar button {
    flex: none;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    cursor: pointer;
  }
  .bar button:hover {
    color: var(--beam);
  }
  .bar svg {
    width: 1.375rem;
    height: 1.375rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
  }
  /* Without a map there is only a sentence. */
  .map:has(:global(.no-map)) {
    height: auto;
  }
</style>
