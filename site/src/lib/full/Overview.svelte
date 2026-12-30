<script lang="ts">
  import { onMount } from "svelte";
  import MenuSuns from "../components/MenuSuns.svelte";
  import { endOf, heldHeadings, OVERVIEW } from "./held.svelte.ts";
  import Icon from "./Icon.svelte";

  /** The parts of a long page in a drawer below the heading that is held. It opens like the drawers of the header. */
  const held = heldHeadings()!;
  const parts = $derived(held.parts());
  const drawn = $derived(parts.every(({ art }) => art));
  const isPictured = $derived(parts.some(({ look }) => look));
  const isNumbered = $derived(parts.some(({ number }) => number));
  let drawer: HTMLElement;
  /** Where the held heading ends, or the header while none is held. */
  let top = $state<number>();

  function follow() {
    const edge = document.querySelector("header")!.getBoundingClientRect().bottom + 2;
    const reached = parts.findLast(({ id }) => {
      const box = document.getElementById(id)?.getBoundingClientRect();
      return box && box.top <= edge && box.bottom > edge;
    })?.id;
    const last = endOf(parts.map(({ id }) => id));
    held.past = last !== reached && last && reached && leftOf(reached) < 64 ? reached : undefined;
    held.current = held.past ? last : reached;
    held.read = last ?? reached;
  }
  /** How much of a part still stands below its heading. */
  function leftOf(id: string) {
    const part = document.getElementById(id)!;
    const heading = part.querySelector(":scope > .heading")!;
    return part.getBoundingClientRect().bottom - heading.getBoundingClientRect().bottom;
  }
  onMount(follow);
  function opening(event: ToggleEvent) {
    if (event.newState !== "open") return;
    const heading =
      held.current && document.querySelector(`#${CSS.escape(held.current)} > .heading`);
    const edge = heading || document.querySelector("header")!;
    top = Math.round(edge.getBoundingClientRect().bottom);
  }
</script>

<svelte:window onscroll={follow} onresize={follow} />

<!-- A press on a link closes the drawer, and the browser then goes to the part. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<nav
  bind:this={drawer}
  id={OVERVIEW}
  popover="auto"
  aria-label="On this page"
  style:--top={top === undefined ? undefined : `${top}px`}
  onbeforetoggle={opening}
  onclick={(event) => (event.target as Element).closest("a") && drawer.hidePopover()}
>
  {#if drawn}
    <div class="suns">
      <MenuSuns
        entries={parts.map(({ id, title, art }) => ({ name: title, href: `#${id}`, art: art! }))}
        at={held.read && `#${held.read}`}
        most={[3, 4, 6, 12]}
      />
    </div>
  {:else}
    <ul>
      {#each parts as { id, title, number, look } (id)}
        <li>
          <a href="#{id}" aria-current={id === held.read ? "true" : undefined}>
            {#if isNumbered}<span class="number">{number}</span>{/if}
            {#if look}<Icon {look} size={40} />{:else if isPictured}<span class="empty"></span>{/if}
            {title}
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</nav>

<style>
  nav {
    position: fixed;
    inset: var(--top, calc(var(--header) + 3.75rem)) 0 auto;
    width: 100%;
    max-width: none;
    max-height: calc(100dvh - var(--top, 8rem));
    margin: 0;
    padding: var(--space-2) var(--sides) var(--space-4);
    border: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
    background: var(--ground-deep);
    color: var(--ink);
    box-shadow: 0 2rem 3rem #000b;
  }
  .suns {
    --sun-size: 4.5rem;
    --sun-name: 800 1rem / 1.15 "Alegreya Sans", sans-serif;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr));
    gap: 0 var(--space-5);
  }
  li a {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 3rem;
    color: var(--ink);
    font: 700 var(--title-4) / 1.1 var(--display);
    text-decoration: none;
  }
  li a:is(:hover, [aria-current]) {
    color: var(--beam);
  }
  /* As the numbers on the map look. A part without a place has none, and its name still stands in line. */
  .number {
    flex: none;
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 50%;
    background: var(--ink);
    color: var(--ink-dark);
    font:
      800 1rem/1 "Alegreya Sans",
      sans-serif;
  }
  /* The room of a picture, so that all names stand in one line. */
  .empty {
    width: 60px;
  }
  .number:empty {
    background: none;
  }
  [aria-current] .number:not(:empty) {
    background: var(--beam);
  }
  @media (min-width: 62.01rem) {
    .suns {
      --sun-size: 5rem;
    }
  }
</style>
