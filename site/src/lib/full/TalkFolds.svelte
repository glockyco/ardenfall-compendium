<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import { openFold } from "./folds.ts";
  import LoreNote from "./LoreNote.svelte";
  import Part from "./Part.svelte";
  import type { TalkQuestion, TalkView } from "./talk.ts";
  import TalkAsks from "./TalkAsks.svelte";
  import TalkBeats from "./TalkBeats.svelte";
  import TalkGreetings from "./TalkGreetings.svelte";
  import TalkQuests from "./TalkQuests.svelte";

  /** Every question as a row that opens its answer. Who says little stands open. */
  const { talk }: { talk: TalkView } = $props();
  const SHORT = 700;
  const isShort = $derived(talk.size <= SHORT);
  const [says, replies] = $derived([
    talk.first.filter(({ kind }) => kind !== "replies"),
    talk.first.filter(({ kind }) => kind === "replies"),
  ]);

  /** An address or a link can lead to a question whose answer is folded. */
  const open = () => openFold(location.hash.slice(1));
  onMount(open);
</script>

<svelte:window onhashchange={open} />

{#snippet question({ id, asks, beats, lore, further }: TalkQuestion)}
  <li {id} class="fold">
    <details open={isShort}>
      <summary>
        <span><TalkAsks {asks} /></span>
      </summary>
      <TalkBeats {beats} />
      {#if lore}<LoreNote {...lore} />{/if}
    </details>
    {#if further.length > 0}
      <ul class="further">
        {#each further as next (next.id)}{@render question(next)}{/each}
      </ul>
    {/if}
  </li>
{/snippet}
{#snippet fold(title: string, inside: Snippet)}
  <li>
    <details>
      <summary><span class="title">{title}</span></summary>
      {@render inside()}
    </details>
  </li>
{/snippet}

<Part id="dialogue" title="Dialogue">
  {#if says.length > 0}
    <div class="first"><TalkBeats beats={says} /></div>
  {/if}
  <ul>
    {#if replies.length > 0}
      {#snippet answers()}<TalkBeats beats={replies} />{/snippet}
      {@render fold("Your first reply", answers)}
    {/if}
    {#each talk.questions as each (each.id)}{@render question(each)}{/each}
    {#if talk.others.length > 0}
      {#snippet greetings()}<TalkGreetings others={talk.others} />{/snippet}
      {@render fold("Other greetings", greetings)}
    {/if}
  </ul>
  <TalkQuests {talk} />
</Part>

<style>
  .first {
    margin-bottom: var(--space-3);
    font-size: var(--text-lead);
  }
  li {
    border-top: 1px solid var(--line);
  }
  ul:not(.further) {
    border-bottom: 1px solid var(--line);
  }
  /* What a player can only ask after an answer stands a step further in. */
  .further {
    padding-left: var(--space-3);
  }
  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 2.75rem;
    padding-block: var(--space-2);
    color: var(--link);
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary:hover :global(*) {
    color: var(--beam);
  }
  .title {
    font-weight: 800;
  }
  /* The same arrow as the other folds. */
  summary::after {
    content: "";
    flex: none;
    width: 0.6rem;
    height: 0.6rem;
    margin-right: var(--space-1);
    border: solid currentColor;
    border-width: 0 2.5px 2.5px 0;
    rotate: 45deg;
    translate: 0 -0.15rem;
  }
  [open] > summary::after {
    rotate: 225deg;
    translate: 0 0.15rem;
  }
  details > :global(:not(summary)) {
    padding-bottom: var(--space-3);
  }
</style>
