<script lang="ts">
  import Part from "./Part.svelte";
  import { inOrder, type TalkView } from "./talk.ts";
  import TalkBeats from "./TalkBeats.svelte";
  import TalkQuests from "./TalkQuests.svelte";

  /** The first words and all questions, each a link to its answer on the page of the conversation. */
  const { talk, href }: { talk: TalkView; href: string } = $props();
  const says = $derived(talk.first.filter(({ kind }) => kind === "says"));
</script>

<Part id="dialogue" title="Dialogue" {href}>
  {#if says.length > 0}<div class="first"><TalkBeats beats={says} /></div>{/if}
  <ul>
    {#each inOrder(talk.questions) as { id, asks } (id)}
      <li><a href="{href}#{id}">{asks[0]!.text}</a></li>
    {/each}
  </ul>
  <TalkQuests {talk} />
</Part>

<style>
  .first {
    margin-bottom: var(--space-3);
  }
  li a {
    display: block;
    max-width: var(--reading);
    padding-block: var(--space-2);
    font-weight: 800;
  }
</style>
