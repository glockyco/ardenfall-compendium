<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { described, titled } from "#lib/build.ts";
  import Page from "./Page.svelte";
  import { inOrder, type TalkView } from "./talk.ts";
  import TalkOpen from "./TalkOpen.svelte";
  import Title from "./Title.svelte";

  /** The whole conversation on a page of its own, with the questions beside it. */
  const { talk }: { talk: TalkView } = $props();
  const questions = $derived(inOrder(talk.questions));
</script>

<Head
  title={titled(`Dialogue with ${talk.name}`)}
  description={described(
    `What ${talk.name} says in Ardenfall: ${questions.map(({ asks }) => asks[0]!.text).join(" ")}`,
  )}
/>
{#snippet kind()}<a href={talk.href}>{talk.name}</a>{/snippet}
<Page>
  {#snippet above()}<Title name="Dialogue with {talk.name}" {kind} />{/snippet}
  {#snippet side()}
    <nav aria-label="Questions">
      <ul>
        {#each questions as { id, asks } (id)}<li><a href="#{id}">{asks[0]!.text}</a></li>{/each}
      </ul>
    </nav>
  {/snippet}
  <TalkOpen {talk} hasTitle={false} />
</Page>

<style>
  li a {
    display: block;
    padding-block: var(--space-2);
  }
  /* On a phone the questions came before, on the page of the person. */
  @media (max-width: 62rem) {
    nav {
      display: none;
    }
  }
</style>
