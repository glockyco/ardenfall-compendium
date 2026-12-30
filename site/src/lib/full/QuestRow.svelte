<script lang="ts">
  import { useDone } from "./done.svelte.ts";
  import Icon from "./Icon.svelte";
  import { mapTie } from "./maptie.svelte.ts";
  import Pieces from "./Pieces.svelte";
  import type { QuestEntry } from "./questlist.server.ts";
  import Show from "./Show.svelte";
  import Tick from "./Tick.svelte";

  /** One quest with whoever starts it, what it asks for, what it brings and how it goes together with others. */
  const { quest }: { quest: QuestEntry } = $props();
  const { id, name, href, giver, where, ask, notes, loss, follows, pay, things } = $derived(quest);
  const done = useDone();
  const tie = mapTie();
</script>

<li
  {id}
  class:follows
  class:chosen={tie?.chosen === id}
  class:pointed={tie?.isPointed([id])}
  class:placed={tie?.has(id)}
  class:done={done.has(id)}
  {@attach tie?.on([id])}
>
  <a class="face" {href} tabindex="-1" aria-hidden="true" data-no-card>
    {#if giver?.picture}
      <img
        src={giver.picture.src}
        srcset={giver.picture.srcset}
        sizes="6rem"
        alt=""
        loading="lazy"
        decoding="async"
      />
    {/if}
  </a>
  <div class="text">
    <h3><a {href} data-no-card>{name}</a></h3>
    <p class="who">
      {#if giver}{#if giver.href}<a href={giver.href}>{giver.name}</a>{:else}{giver.name}{/if}{/if}
      <Pieces pieces={where} />
    </p>
    <p class="ask">{ask}</p>
    {#each notes as pieces, at (at)}<p class="note"><Pieces {pieces} /></p>{/each}
    {#if loss}<p class="note"><Pieces pieces={loss} /></p>{/if}
  </div>
  <div class="gain">
    {#each pay as text (text)}<strong>{text}</strong>{/each}
    {#each things as { name: thing, href: page, look } (thing)}
      <a class="thing" href={page}>
        {#if look}<Icon {look} size={28} />{/if}{thing}
      </a>
    {/each}
  </div>
  <div class="acts"><Tick quest={id} {name} /><Show {id} {name} /></div>
</li>

<style>
  li {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: 5.5rem minmax(0, 1fr) auto 2.75rem;
    gap: var(--space-1) var(--space-3);
    align-items: start;
    padding: var(--space-3) 0;
  }
  li + :global(li) {
    border-top: 1px solid var(--line);
  }
  li::before {
    content: "";
    position: absolute;
    inset: 0 -0.75rem;
    z-index: -1;
    clip-path: var(--chipped);
  }
  .pointed::before {
    background: var(--panel);
  }
  .chosen::before {
    background: var(--lit);
  }
  @media (hover: hover) {
    .placed {
      cursor: pointer;
    }
  }
  /* What follows a quest hangs from it by a line. */
  .follows {
    margin-left: var(--space-5);
    grid-template-columns: 4.25rem minmax(0, 1fr) auto 2.75rem;
  }
  .follows::after {
    content: "";
    position: absolute;
    top: 0;
    left: -1.375rem;
    width: 0.875rem;
    height: 3rem;
    border: solid var(--line-control);
    border-width: 0 0 2px 2px;
  }
  .face {
    display: block;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 50%;
    background: var(--sun-person);
    transition: scale var(--calm) var(--ease);
  }
  .face img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: 50% 100%;
    scale: 1.3;
    transform-origin: 50% 10%;
  }
  h3 {
    font: 700 var(--title-3) / 1.05 var(--display);
    text-wrap: balance;
  }
  h3 a {
    color: var(--ink);
    text-decoration: none;
  }
  li:has(h3 a:hover, .face:hover) h3 a {
    color: var(--beam);
  }
  .who {
    margin-top: var(--space-1);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .ask {
    margin-top: var(--space-1);
    line-height: 1.4;
    text-wrap: pretty;
  }
  .note {
    margin-top: var(--space-1);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .gain {
    display: grid;
    justify-items: end;
    gap: var(--space-0);
    padding-top: var(--space-1);
    text-align: right;
  }
  strong {
    font-weight: 800;
    white-space: nowrap;
  }
  .thing {
    display: grid;
    justify-items: end;
    max-width: 8rem;
    font-size: var(--text-small);
  }
  /* What a reader can do with the quest: tick it, and see where it starts. */
  .acts {
    display: grid;
    gap: var(--space-0);
    justify-self: end;
    margin-top: -0.5rem;
  }
  .done .face,
  .done .text,
  .done .gain {
    opacity: 0.62;
  }
  .done .face {
    filter: grayscale(0.7);
  }
  @media (max-width: 48rem) {
    li,
    .follows {
      grid-template-columns: 4rem minmax(0, 1fr) 2.75rem;
      column-gap: var(--space-2);
    }
    .follows {
      margin-left: var(--space-4);
      grid-template-columns: 3.25rem minmax(0, 1fr) 2.75rem;
    }
    .follows::after {
      left: -0.875rem;
      width: 0.5rem;
      height: 2.5rem;
    }
    .acts {
      grid-area: 1 / 3 / span 2;
    }
    .gain {
      grid-column: 2;
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--space-3);
      padding: 0;
    }
    .thing {
      display: flex;
      align-items: center;
      text-align: left;
      gap: var(--space-1);
      max-width: none;
    }
  }
</style>
