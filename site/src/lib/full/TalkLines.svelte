<script lang="ts">
  import type { Piece } from "./links.ts";
  import type { TalkSpeech } from "./talk.ts";

  /** What someone says, a paragraph for each time that the game waits for a click. */
  const { lines }: { lines: readonly TalkSpeech[] } = $props();
</script>

{#each lines as { speaker, parts }, at (at)}
  <p class="spoken">
    {#if speaker}<b>{speaker}:</b>{/if}
    {#each parts as { pieces, isAct }, index (index)}{index > 0 ? " " : ""}{#if isAct}<em>
          {@render words(pieces)}
        </em>{:else}{@render words(pieces)}{/if}{/each}
  </p>
{/each}
{#snippet words(pieces: readonly Piece[])}{#each pieces as { text, href }, at (at)}{#if href}<a
        {href}
      >
        {text}
      </a>{:else}{text}{/if}{/each}{/snippet}

<style>
  p {
    max-width: var(--reading);
    line-height: 1.45;
  }
  p + p {
    margin-top: var(--space-1);
  }
  /* The game shows it between stars, in another color. */
  em {
    color: var(--ink-soft);
  }
</style>
