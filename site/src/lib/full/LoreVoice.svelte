<script lang="ts">
  import Face from "./Face.svelte";
  import type { LoreVoiceView } from "./lore.ts";
  import Pieces from "./Pieces.svelte";

  /** What one person or one book says. The second of two looks back at the first from the other side. */
  const { name, href, figure, isBook, who, quote, notes, isAnswer = false }: LoreVoiceView & { isAnswer?: boolean } = $props(); // prettier-ignore
</script>

<li class:answer={isAnswer} class:bare={isBook && !figure}>
  {#if isBook && figure}
    <img src={figure.src} srcset={figure.srcset} sizes="7rem" alt="" loading="lazy" />
  {:else if !isBook}<Face picture={figure} isLarge />{/if}
  <div>
    <p class="who">
      <a {href}>{name}</a>
      {#if who.length > 0}<small><Pieces pieces={who} isRow /></small>{/if}
    </p>
    <!-- prettier-ignore -->
    <blockquote class="spoken">"{#each quote as { text, kind }, at (at)}{#if kind === "act"}<em>{text}</em>{:else if kind === "ours"}<span>{text}</span>{:else}{text}{/if}{/each}"</blockquote>
    {#each notes as pieces, at (at)}<p class="note"><Pieces {pieces} isRow /></p>{/each}
  </div>
</li>

<style>
  li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: start;
    gap: var(--space-3);
  }
  .answer {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .answer > :global(:first-child) {
    grid-area: 1 / 2;
  }
  .answer > div {
    grid-area: 1 / 1;
  }
  /* The game has no picture of some notes. */
  .bare {
    grid-template-columns: minmax(0, 1fr);
  }
  .bare > div {
    grid-area: auto;
  }
  img {
    width: clamp(4rem, 10vw, 7rem);
    height: clamp(4rem, 10vw, 7rem);
    object-fit: contain;
  }
  p {
    margin: 0;
  }
  .who a {
    font: var(--font-name);
  }
  small {
    display: block;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  blockquote {
    margin-top: var(--space-2);
    font: var(--font-lead);
  }
  em,
  blockquote span {
    color: var(--ink-soft);
  }
  .note {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font: var(--font-small);
  }
</style>
