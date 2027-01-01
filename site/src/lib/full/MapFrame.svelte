<script lang="ts" module>
  import type { WorldMap } from "../../../../pipeline/src/map/world.ts";

  /** What every map of a page needs. */
  export interface Ground {
    container: HTMLElement;
    map: WorldMap;
    tileUrl: (tile: string) => string;
    onZoom: (limits: { canZoomIn: boolean; canZoomOut: boolean }) => void;
    onVain: () => void;
    onLost: (reason?: unknown) => void;
  }
</script>

<script
  lang="ts"
  generics="M extends { zoomIn(): void; zoomOut(): void; reset(): void; grab(by: 'page' | 'map'): void; destroy(): void }"
>
  import { onMount, type Snippet } from "svelte";
  import { page } from "$app/state";
  import MapControls from "#lib/components/MapControls.svelte";
  import NoMap from "./NoMap.svelte";

  interface Props {
    /** Loads the code of the map and starts it. */
    mount: (ground: Ground) => Promise<M>;
    /** The map while it is there. */
    map?: M | undefined;
    /** What the button for the first view says. */
    whole: string;
    /** What another key does on this map, for screen readers. */
    keys?: string;
    /** What stands above the map. */
    above?: Snippet;
    /** What lies over the map. */
    children?: Snippet;
    /** Whether the browser can't draw it. The page then needs no buttons that move it. */
    isLost?: boolean;
    /** The links to larger maps. */
    links: Snippet;
    /** The same map without movement, for a browser that can't draw this one. */
    still?: Snippet | undefined;
  }
  let {
    mount,
    map = $bindable(),
    isLost = $bindable(false),
    whole,
    keys,
    above,
    children,
    links,
    still,
  }: Props = $props();

  let container = $state<HTMLElement>()!;
  let limits = $state({ canZoomIn: true, canZoomOut: true });
  let hint = $state(false);
  /** What stopped the map. */
  let stopped = $state.raw<unknown>();

  $effect(() => map?.grab(page.state.isMapOver ? "map" : "page"));

  onMount(() => {
    let gone = false;
    let made: M | undefined;
    const seen = new IntersectionObserver(
      async (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen.disconnect();
        const giveUp = (reason?: unknown) => {
          console.warn("The map can't be drawn here.", reason);
          made?.destroy();
          made = map = undefined;
          stopped = reason;
          isLost = true;
        };
        try {
          const answer = await fetch("/map/map.json");
          if (!answer.ok) throw new Error(`map.json: ${answer.status}`);
          made = await mount({
            container,
            map: (await answer.json()) as WorldMap,
            tileUrl: (tile) => `/tiles/${tile}.webp`,
            onZoom: (next) => (limits = next),
            onVain() {
              if (hint) return;
              hint = true;
              setTimeout(() => (hint = false), 2200);
            },
            onLost: giveUp,
          });
        } catch (error) {
          return giveUp(error);
        }
        if (gone) made.destroy();
        else map = made;
      },
      { rootMargin: "300px" },
    );
    seen.observe(container);
    return () => {
      gone = true;
      seen.disconnect();
      made?.destroy();
    };
  });
</script>

{#if isLost && still}
  <figure>
    <div class="frame" role="region" aria-label="Map">{@render still()}</div>
    <figcaption>{@render links()}</figcaption>
  </figure>
{:else if isLost}<NoMap reason={stopped} children={links} />{:else}<figure>
    {@render above?.()}
    <div class="frame" role="region" aria-label="Map">
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        class="live"
        bind:this={container}
        tabindex="0"
        role="group"
        aria-label="Map. Move it with the arrow keys, and zoom with plus and minus.{keys
          ? ` ${keys}`
          : ''}"
      ></div>
      {@render children?.()}
      <noscript>
        {#if still}{@render still()}{:else}<p class="none">The map didn't load.</p>{/if}
      </noscript>
      {#if !map}<p class="loading" role="status">Loading the map</p>{/if}
      {#if map}<MapControls {map} {limits} {hint} {whole} />{/if}
    </div>
    <figcaption>{@render links()}</figcaption>
  </figure>{/if}

<style>
  figure {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .frame {
    position: relative;
    isolation: isolate;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: var(--ground-deep);
  }
  /* The ground alone, without the tabs above it and the links below it, needs that much for its marks to stand apart. */
  @media (min-width: 62.01rem) {
    .frame {
      min-height: 24rem;
    }
  }
  .live {
    position: absolute;
    inset: 0;
    z-index: 0;
    cursor: grab;
    user-select: none;
  }
  .live:global(.dragging),
  .live:global(.dragging) :global(*) {
    cursor: grabbing;
  }
  .live :global(.ground) {
    position: absolute;
    inset: 0;
  }
  .live:focus-visible {
    outline-offset: -4px;
  }
  .none {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding: var(--space-3);
    background: var(--ground-deep);
  }
  .loading {
    max-width: none;
    font: var(--font-small);
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
    color: var(--ink-soft);
    pointer-events: none;
  }
  @media (prefers-reduced-motion: no-preference) {
    .loading {
      animation: waiting 1.6s ease-in-out infinite alternate;
    }
  }
  @keyframes waiting {
    to {
      /* Fainter, nobody could read it. */
      opacity: 0.7;
    }
  }
  figcaption {
    padding-top: var(--space-2);
    color: var(--ink-soft);
    font: var(--font-small);
  }
</style>
