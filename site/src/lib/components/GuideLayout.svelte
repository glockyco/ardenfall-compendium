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
    /** Sections with `data-pin` move the map to that pin while the reader is in them. */
    children: Snippet;
  }
  const { map, note, intro, children }: Props = $props();

  let text: HTMLElement;
  let active = $state<string>();

  onMount(() => {
    const beside = matchMedia("(min-width: 56.25rem)");
    let reading: Element[] = [];
    let read: string | undefined;
    let waiting = 0;
    // The map waits until the reader has settled. A quick scroll past five sections moves it once.
    const settle = () => {
      clearTimeout(waiting);
      waiting = window.setTimeout(() => (active = read), 180);
    };
    const scrolled = () => {
      if (read !== active) settle();
    };
    addEventListener("scroll", scrolled, { passive: true });
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          reading = reading.filter((section) => section !== entry.target);
          if (entry.isIntersecting) reading.push(entry.target);
        }
        // A route inside a section has a place of its own, so the innermost one counts.
        const section = reading.find(
          (outer) => !reading.some((other) => other !== outer && outer.contains(other)),
        );
        read = beside.matches && section instanceof HTMLElement ? section.dataset.pin : undefined;
        settle();
      },
      // A line a third down the window. The section that crosses it is the one being read.
      { rootMargin: "-33% 0% -66.9% 0%" },
    );
    for (const section of text.querySelectorAll("[data-pin]")) observer.observe(section);
    return () => {
      observer.disconnect();
      removeEventListener("scroll", scrolled);
      clearTimeout(waiting);
    };
  });
</script>

<div class="layout">
  <div class="intro">{@render intro()}</div>
  <div class="map">
    <div class="frame">
      <div class="pane"><MapPane {...map} {active} /></div>
      <p>{note}</p>
    </div>
    <ul>
      {#each map.pins as pin (pin.id)}
        <li>
          <a href="#{pin.section}"><PinMark label={pin.label} tone={pin.tone} />{pin.name}</a>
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
  }
</style>
