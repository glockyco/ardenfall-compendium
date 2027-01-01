<script lang="ts">
  import type { Snippet } from "svelte";
  import type { ShownTopic } from "../topics.server.ts";
  import BugNote from "../BugNote.svelte";
  import Part from "../Part.svelte";
  import Pieces from "../Pieces.svelte";
  import GameSign from "./GameSign.svelte";

  interface Props {
    topic: ShownTopic;
    /** The numbers of the topic. */
    drawing: Snippet<[id: string]>;
  }
  /** One rule of the game: what to do, a drawing with the numbers, and what the drawing leaves open. */
  const { topic, drawing }: Props = $props();
  const { id, title, advice, lead, notes } = $derived(topic);
  /** The table of the levels is long and narrow, so its notes stand beside it. */
  const isTall = $derived(id === "levels");
</script>

<Part {id} {title}>
  <div class="topic" class:tall={isTall}>
    <p class="lead"><Pieces pieces={[...advice, { text: " " }, ...lead]} /></p>
    <div class="drawing">{@render drawing(id)}</div>
    {#if notes.length > 0}
      <ul class="notes" style:--notes={Math.min(notes.length, 3)}>
        {#each notes as { id: noteId, title: name, pieces, sign, bugs } (noteId)}
          <li>
            <Part id={noteId} title={name} level="h3">
              {#if pieces.length > 0}<p><Pieces {pieces} /></p>{/if}
              {#if sign}<div class="sign"><GameSign {sign} /></div>{/if}
              {#each bugs as { href, text, lastSeen } (href)}<BugNote
                  {href}
                  pieces={[{ text }]}
                  {lastSeen}
                />{/each}
            </Part>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</Part>

<style>
  .sign {
    margin-top: var(--space-2);
  }
  .lead {
    max-width: var(--reading);
    font: var(--font-lead);
  }
  .drawing:not(:empty) {
    margin-top: var(--space-3);
  }
  /* The columns end at about the same height, so no note stands alone in a row of its own. */
  .notes {
    columns: 18rem var(--notes);
    column-gap: var(--space-5);
    margin: var(--space-5) 0 calc(-1 * var(--space-4));
  }
  .notes > li {
    max-width: var(--reading);
    padding-bottom: var(--space-4);
    break-inside: avoid;
  }
  @media (min-width: 62.01rem) {
    .tall {
      display: grid;
      /* As the tables of 'Tables' stand. */
      grid-template-columns: repeat(12, minmax(0, 1fr));
      column-gap: var(--space-5);
    }
    .tall .lead {
      grid-column: 1 / -1;
    }
    .tall .drawing {
      grid-column: span 7;
    }
    .tall .notes {
      grid-column: span 5;
      columns: 1;
      margin-top: var(--space-3);
    }
  }
</style>
