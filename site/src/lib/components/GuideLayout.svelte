<script lang="ts">
  import { onMount, type ComponentProps, type Snippet } from "svelte";
  import MapPane from "./MapPane.svelte";
  import PinMark from "./PinMark.svelte";

  interface Props {
    map: Omit<ComponentProps<typeof MapPane>, "active">;
    /** What the lines on the map mean. It stands below the map. */
    note: string;
    /** What comes before the map on a narrow screen. */
    intro: Snippet;
    /** The map marks the pin of the section with `data-pin` that the reader is in. */
    children: Snippet;
  }
  const { map, note, intro, children }: Props = $props();

  let layout: HTMLElement;
  let text: HTMLElement;
  let active = $state<string>();

  onMount(() => {
    const beside = matchMedia("(min-width: 56.25rem)");
    const parts = [...text.querySelectorAll<HTMLElement>("section, h2")];
    /** The same without the routes, which are sections inside others. */
    const outer = parts.filter((part) => !part.parentElement!.closest("section"));
    const covered = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    /** Where a link has led, until the reader reads on, and what crossed the line when they got there. */
    let led: { to: HTMLElement; instead?: HTMLElement | undefined; isThere: boolean } | undefined;
    /** The last pin that a link led to. */
    let chosen: string | undefined;

    /** The section at a line a third down the window. */
    function atLine() {
      const line = innerHeight / 3;
      const hasBegun = (part: HTMLElement) => part.getBoundingClientRect().top <= line;
      const isOn = (part: HTMLElement) =>
        hasBegun(part) && part.getBoundingClientRect().bottom > line;
      // A route has a place of its own, so the innermost section counts.
      const inner = parts.findLast((part) => part.matches("section") && isOn(part));
      if (inner) return inner;
      // Between two sections the last one counts, and at a heading the one that it opens.
      const last = outer.findLastIndex(hasBegun);
      return [outer[last], outer[last + 1]].find((part) => part?.matches("section"));
    }
    /** A route without a pin of its own leads to the place of the section around it. */
    const pinOf = (section: HTMLElement | undefined) =>
      section?.closest<HTMLElement>("[data-pin]")?.dataset.pin;
    function read() {
      const now = atLine();
      if (led?.isThere) {
        const { top, bottom } = led.to.getBoundingClientRect();
        if (led.instead !== now || bottom < covered || top > innerHeight) led = undefined;
      } else if (led) {
        // A short section can end above the line. It still is the one that the reader asked for.
        led.instead = now;
        led.isThere = true;
      }
      const section = led?.to ?? now;
      // On a phone the map stands above the text. Back at the map, the reader finds the pin they came from.
      active = section || beside.matches ? pinOf(section) : chosen;
    }
    /** Marks the pin of a section before the page has moved there. */
    function follow(hash: string) {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (target instanceof HTMLDetailsElement) target.open = true;
      const to = target?.closest<HTMLElement>("section");
      if (!to || !text.contains(to)) return;
      led = { to, isThere: false };
      active = pinOf(to);
      chosen = active ?? chosen;
    }
    function clicked(event: MouseEvent) {
      const link = (event.target as Element).closest("a");
      const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
      // The map takes the click back at the end of a drag.
      if (!link?.hash || event.defaultPrevented || opensElsewhere) return;
      if (link.pathname === location.pathname) follow(link.hash);
    }
    follow(location.hash);
    read();
    layout.addEventListener("click", clicked);
    addEventListener("scroll", read, { passive: true });
    // A part that opens or a picture that loads moves the text as well.
    const resized = new ResizeObserver(read);
    resized.observe(text);
    return () => {
      layout.removeEventListener("click", clicked);
      removeEventListener("scroll", read);
      resized.disconnect();
    };
  });
</script>

<div class="layout" bind:this={layout}>
  <div class="intro">{@render intro()}</div>
  <div class="map">
    <div class="frame">
      <div class="pane"><MapPane {...map} {active} /></div>
      <p>{note}</p>
    </div>
    <ul>
      {#each map.pins as pin (pin.id)}
        <li>
          <a href="#{pin.section}" class:active={pin.id === active}>
            <PinMark label={pin.label} tone={pin.tone} />{pin.name}
          </a>
        </li>
      {/each}
    </ul>
  </div>
  <div class="text" bind:this={text}>{@render children()}</div>
</div>

<style>
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 38rem) minmax(22rem, 1fr);
    grid-template-rows: auto 1fr;
    column-gap: 1rem;
    padding-left: var(--sides);
  }
  .intro,
  .text {
    grid-column: 1;
    container-type: inline-size;
  }
  .intro {
    padding-top: var(--space-4);
  }
  .text {
    padding-bottom: var(--space-6);
  }
  /* The footer's brush edge reaches up over the end of the column. */
  .map {
    grid-column: 2;
    grid-row: 1 / 3;
    padding-bottom: var(--brush);
  }
  .frame {
    position: sticky;
    top: var(--header);
    display: flex;
    flex-direction: column;
    height: calc(100svh - var(--header));
  }
  .pane {
    flex: 1;
    min-height: 0;
  }
  p {
    padding: 0.5rem 1rem 0.75rem;
    color: var(--ink-soft);
    font-size: var(--text-small);
    text-align: center;
  }
  ul {
    display: none;
  }

  @media (max-width: 56.2475rem) {
    .map {
      padding-bottom: 0;
    }
    .layout {
      display: block;
      padding: 0 var(--gutter);
    }
    .intro {
      padding-top: var(--space-3);
    }
    .map {
      margin: var(--space-4) calc(-1 * var(--gutter)) 0;
    }
    .frame {
      position: static;
      height: auto;
    }
    .pane {
      flex: none;
      height: min(100vw, 70svh);
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
      gap: 0 1rem;
      padding: 0.5rem var(--gutter) 0;
    }
    p {
      padding: 0.5rem var(--gutter);
      text-align: left;
    }
    li {
      padding-block: 0.15rem;
    }
    li a {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 2.75rem;
      color: var(--ink);
      line-height: 1.15;
      text-decoration: none;
    }
    li a.active {
      color: var(--beam);
    }
  }
</style>
