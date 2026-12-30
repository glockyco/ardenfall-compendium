<script lang="ts">
  import { onMount } from "svelte";
  import { openFold } from "./folds.ts";
  import FoldRow from "./FoldRow.svelte";
  import Part from "./Part.svelte";
  import type { TalkView } from "./talk.ts";
  import TalkAnswer from "./TalkAnswer.svelte";
  import TalkLines from "./TalkLines.svelte";
  import TalkReplies from "./TalkReplies.svelte";

  /** What someone says, by the lines that a player can say to them. */
  const { id, title, talks }: { id: string; title: string; talks: readonly TalkView[] } = $props();
  /** An address can lead to a line whose answer is folded. */
  const open = () => openFold(decodeURIComponent(location.hash.slice(1)));
  onMount(open);
</script>

<svelte:window onhashchange={open} />

<Part {id} {title}>
  {#each talks as talk, at (at)}
    {#if talk.who}<Part title={talk.who} level="h3">{@render conversation(talk)}</Part>
    {:else}{@render conversation(talk)}{/if}
  {/each}
</Part>

{#snippet conversation({ who, first, questions, others, quests, isShort }: TalkView)}
  {@const isLong = first.some(({ kind }) => kind === "replies")}
  {#if first.length > 0}
    {#if isLong}{@render heading("First meeting", who)}{/if}
    <TalkAnswer beats={first} open={isShort} isInner={false} />
  {/if}
  {#if questions.length > 0}
    {#if isLong}{@render heading("Questions", who)}{/if}
    <TalkReplies replies={questions} open={isShort} />
  {/if}
  {#if others.length > 0}
    {@render heading("Other greetings", who)}
    {#each others as { when, lines }, at (at)}
      <div class="greeting">
        <p class="when">{when}:</p>
        <TalkLines {lines} />
      </div>
    {/each}
  {/if}
  {#if quests.length > 0}
    {@render heading("During and after quests", who)}
    <p class="soft">Contains quest spoilers.</p>
    <ul>
      {#each quests as { name, answers } (name)}
        <FoldRow>
          {#snippet label()}{name}{/snippet}
          {#if answers.some(({ cases }) => cases.some(({ when }) => when === "Or"))}
            <p class="soft">Which answer you get depends on what you did in the quest.</p>
          {/if}
          {#each answers as { ask, cases }, at (at)}
            <div class="greeting">
              <p class="ask">{ask ?? "Greeting"}</p>
              {#each cases as { when, beats }, index (index)}
                {#if when}<p class="when">{when}:</p>{/if}
                <TalkAnswer {beats} open={false} />
              {/each}
            </div>
          {/each}
        </FoldRow>
      {/each}
    </ul>
  {/if}
{/snippet}

{#snippet heading(text: string, who: string | null)}
  <svelte:element this={who ? "h4" : "h3"} class="heading">{text}</svelte:element>
{/snippet}

<style>
  /* As the headings between the choices of a quest. */
  .heading {
    margin-top: var(--space-3);
    margin-bottom: var(--space-1);
    color: var(--ink);
    font:
      800 var(--text) / 1.3 "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
  .heading:first-child {
    margin-top: 0;
  }
  .greeting + .greeting {
    margin-top: var(--space-2);
  }
  .soft {
    color: var(--ink-soft);
  }
  .when {
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 800;
  }
  .greeting > * + .when {
    margin-top: var(--space-2);
  }
  .ask {
    font-weight: 800;
  }
</style>
