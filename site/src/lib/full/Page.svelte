<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** The map, which stays in view beside the text. */
    map?: Snippet | undefined;
    /** What the map shows, for screen readers. */
    label?: string;
    /** Whether the text keeps to one column when no map stands beside it. */
    isNarrow?: boolean;
    /** Whether the map is as high as the text beside it, because other things follow across the page. */
    isBand?: boolean;
    /** Whether the list takes more room than the map, which shows the whole land with a few marks. */
    isSplit?: boolean;
    /** Whether the list of a split page is a table or has two columns. */
    isTextWide?: boolean;
    /** A heading above both. */
    heading?: string | undefined;
    children: Snippet;
  }
  const {
    map,
    label = "Map",
    isNarrow = false,
    isBand = false,
    isSplit = false,
    isTextWide = false,
    heading,
    children,
  }: Props = $props();
</script>

<div
  class="page"
  class:mapped={map}
  class:narrow={isNarrow && !map}
  class:band={isBand}
  class:split={isSplit}
  class:wide={isTextWide}
>
  {#if heading}<h2>{heading}</h2>{/if}
  <div class="text">{@render children()}</div>
  {#if map}
    <aside aria-label={label}><div class="map" id="map">{@render map()}</div></aside>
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
    .band.mapped {
      grid-template-columns: minmax(19rem, 1fr) minmax(0, 2fr);
    }
    .band .text {
      /* A row to a line, and a short text spread over the height of the map. */
      --columns: 1;
      display: grid;
      align-content: space-between;
    }
    .band aside {
      min-height: 22.5rem;
    }
    .band .map {
      position: static;
      height: 100%;
    }
  }
  /* Without a map there is only a sentence. */
  .map:has(:global(.no-map)) {
    height: auto;
  }
</style>
