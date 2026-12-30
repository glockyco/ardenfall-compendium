<script lang="ts">
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import { inOrder, type TalkQuestion, type TalkView } from "./talk.ts";
  import TalkAsks from "./TalkAsks.svelte";
  import TalkBeats from "./TalkBeats.svelte";
  import TalkGreetings from "./TalkGreetings.svelte";
  import TalkQuests from "./TalkQuests.svelte";

  /** The conversation to read from top to bottom, with every answer in sight. */
  interface Props {
    talk: TalkView;
    /** Whether the rest of a long conversation waits for a press. */
    isShort?: boolean;
    /** Without it, the page has a title that says the same. */
    hasTitle?: boolean;
  }
  const { talk, isShort = false, hasTitle = true }: Props = $props();
  const all = $derived(inOrder(talk.questions));
  /** So many questions stand open before the rest waits. */
  const OPEN = 3;
  const open = $derived(isShort && all.length > OPEN + 1 ? OPEN : all.length);
</script>

{#snippet question({ id, asks, beats }: TalkQuestion)}
  <div class="question" {id}>
    <TalkAsks {asks} />
    <TalkBeats {beats} />
  </div>
{/snippet}

{#snippet conversation()}
  <div class="question"><TalkBeats beats={talk.first} /></div>
  {#each all.slice(0, open) as each (each.id)}{@render question(each)}{/each}
  {#if open < all.length}
    <More title="{all.length - open} more questions">
      {#each all.slice(open) as each (each.id)}{@render question(each)}{/each}
    </More>
  {/if}
  {#if talk.others.length > 0}
    <Part id="greetings" title="Other greetings" level="h3">
      <TalkGreetings others={talk.others} />
    </Part>
  {/if}
  <TalkQuests {talk} />
{/snippet}

{#if hasTitle}<Part id="dialogue" title="Dialogue">{@render conversation()}</Part>
{:else}<div>{@render conversation()}</div>{/if}

<style>
  .question + :global(.question) {
    margin-top: var(--space-4);
  }
</style>
