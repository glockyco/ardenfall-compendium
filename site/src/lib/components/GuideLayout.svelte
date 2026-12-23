<script lang="ts">
  import { onMount, type ComponentProps, type Snippet } from "svelte";
  import MapPane from "./MapPane.svelte";
  import PinMark from "./PinMark.svelte";

  interface Props {
    map: Omit<ComponentProps<typeof MapPane>, "active">;
    /** What comes before the map on a narrow screen. */
    intro: Snippet;
    /** Sections with `data-pin` move the map to that pin while the reader is in them. */
    children: Snippet;
  }
  const { map, intro, children }: Props = $props();

  let text: HTMLElement;
  let active = $state<string>();

  onMount(() => {
    const beside = matchMedia("(min-width: 56.25rem)");
    let reading: Element[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          reading = reading.filter((section) => section !== entry.target);
          if (entry.isIntersecting) reading.push(entry.target);
        }
        const [section] = reading;
        active = beside.matches && section instanceof HTMLElement ? section.dataset.pin : undefined;
      },
      // A line a third down the window. The section that crosses it is the one being read.
      { rootMargin: "-33% 0% -66.9% 0%" },
    );
    for (const section of text.querySelectorAll("[data-pin]")) observer.observe(section);
    return () => observer.disconnect();
  });
</script>

<div class="layout">
  <div class="intro">{@render intro()}</div>
  <div class="map">
    <div class="frame"><MapPane {...map} {active} /></div>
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
    grid-template-columns: minmax(0, 38rem) minmax(24rem, 1fr);
    grid-template-rows: auto 1fr;
    column-gap: 1rem;
    padding-left: var(--gutter);
  }
  .intro,
  .text {
    grid-column: 1;
    container-type: inline-size;
  }
  .intro {
    padding-top: 2.5rem;
  }
  .text {
    padding-bottom: 4rem;
  }
  .map {
    grid-column: 2;
    grid-row: 1 / 3;
  }
  .frame {
    position: sticky;
    top: var(--header);
    height: calc(100svh - var(--header));
  }
  ul {
    display: none;
  }

  @media (max-width: 56.2475rem) {
    .layout {
      display: block;
      padding: 0 var(--gutter);
    }
    .intro {
      padding-top: 1.75rem;
    }
    .map {
      margin: 1.5rem calc(-1 * var(--gutter)) 0;
    }
    .frame {
      position: static;
      height: min(100vw, 70svh);
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
      gap: 0 1rem;
      padding: 0.5rem var(--gutter) 0;
    }
    li a {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 2.5rem;
      color: var(--ink);
      line-height: 1.15;
      text-decoration: none;
    }
  }
</style>
