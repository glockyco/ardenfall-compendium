<script lang="ts">
  import Pieces from "./Pieces.svelte";
  import type { TalkBeat } from "./talk.ts";
  import TalkAnswer from "./TalkAnswer.svelte";
  import TalkLines from "./TalkLines.svelte";
  import TalkReplies from "./TalkReplies.svelte";

  /** What someone answers, with what others hear instead and what a player can say next. */
  interface Props {
    beats: readonly TalkBeat[];
    open: boolean;
    /** Whether it answers what a player said, rather than begins the talk. */
    isInner?: boolean;
  }
  const { beats, open, isInner = true }: Props = $props();
  /** Where different answers or replies end and everyone hears the same again. */
  const joint = (at: number) => {
    const before = beats[at - 1]?.kind;
    if (beats[at]?.kind === "effects") return null;
    if (before === "replies") return "Whatever you say:";
    return before === "cases" ? "After any of these answers:" : null;
  };
</script>

{#each beats as beat, at (at)}
  {@const again = joint(at)}
  <div>
    {#if again}<p class="when">{again}</p>{/if}
    {#if beat.kind === "says"}
      <TalkLines lines={beat.lines} />
    {:else if beat.kind === "effects"}
      {#each beat.effects as pieces, index (index)}<p class="effect"><Pieces {pieces} /></p>{/each}
    {:else if beat.kind === "replies"}
      <TalkReplies replies={beat.replies} {open} {isInner} />
    {:else}
      {#each beat.cases as { when, beats: next }, index (index)}
        <div class="case">
          {#if beat.kind === "chance"}
            {#if index > 0}<p class="when">Or, by chance:</p>{/if}
          {:else}
            <p class="when">{when ?? "Otherwise"}:</p>
          {/if}
          <TalkAnswer beats={next} {open} {isInner} />
        </div>
      {/each}
    {/if}
  </div>
{/each}

<style>
  .case + .case,
  .when:first-child:not(:only-child) {
    margin-top: var(--space-1);
  }
  .when,
  .effect {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .when {
    font-weight: 800;
  }
</style>
