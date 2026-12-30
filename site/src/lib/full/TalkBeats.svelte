<script lang="ts">
  import Pieces from "./Pieces.svelte";
  import Tag from "./Tag.svelte";
  import type { TalkBeat } from "./talk.ts";
  import TalkAsks from "./TalkAsks.svelte";
  import TalkBeats from "./TalkBeats.svelte";
  import TalkLines from "./TalkLines.svelte";

  /** One answer with all that follows it: what a player can reply, and what others hear instead. */
  const { beats }: { beats: readonly TalkBeat[] } = $props();
</script>

<div class="beats">
  {#each beats as beat, at (at)}
    {#if beat.kind === "says"}
      <div><TalkLines lines={beat.lines} /></div>
    {:else if beat.kind === "effects"}
      <p class="effects">
        {#each beat.effects as pieces, index (index)}<span><Pieces {pieces} /></span>{/each}
      </p>
    {:else if beat.kind === "asked"}
      <p class="soft">
        The rest is the same as under <a href={beat.href}>{beat.ask}</a>
      </p>
    {:else if beat.kind === "replies"}
      <ul>
        {#each beat.replies as { asks, beats: next }, index (index)}
          <li>
            <TalkAsks {asks} />
            <TalkBeats beats={next} />
          </li>
        {/each}
      </ul>
    {:else if beat.kind === "chance"}
      <div class="cases">
        <p class="when">One of these, by chance:</p>
        {#each beat.cases as { beats: next }, index (index)}<TalkBeats beats={next} />{/each}
      </div>
    {:else}
      <div class="cases">
        {#each beat.cases as { when, beats: next }, index (index)}
          <div>
            {#if when}<p class="when"><Tag text={when} /></p>{/if}
            <TalkBeats beats={next} />
          </div>
        {/each}
      </div>
    {/if}
  {/each}
</div>

<style>
  .beats,
  .cases,
  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
  }
  ul,
  .cases {
    gap: var(--space-3);
  }
  li {
    display: grid;
    gap: var(--space-0);
  }
  /* A reply stands below the answer to which it belongs. */
  li {
    padding-left: var(--space-3);
    border-left: 2px solid var(--line-control);
  }
  /* What depends on two things at once. */
  .cases :global(.cases) {
    padding-left: var(--space-3);
    border-left: 2px solid var(--line);
  }
  .when {
    margin-bottom: var(--space-1);
  }
  .effects,
  .soft {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .effects {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    color: var(--accent);
    font-weight: 800;
  }
</style>
