<script lang="ts">
  import PersonPage from "#lib/full/PersonPage.svelte";
  import TalkExcerpt from "#lib/full/TalkExcerpt.svelte";
  import TalkFolds from "#lib/full/TalkFolds.svelte";
  import TalkOpen from "#lib/full/TalkOpen.svelte";
  import TalkPage from "#lib/full/TalkPage.svelte";

  const { data } = $props();
</script>

{#if data.draft === "talk" && data.talk}
  <TalkPage talk={data.talk} />
{:else}
  {#snippet dialogue()}
    {#if data.talk}
      {#if data.draft === "folds"}<TalkFolds talk={data.talk} />
      {:else if data.draft === "open"}<TalkOpen talk={data.talk} isShort />
      {:else}<TalkExcerpt talk={data.talk} href="/people/{data.address}/talk" />{/if}
    {/if}
  {/snippet}
  <PersonPage {data} dialogue={data.talk ? dialogue : undefined} />
{/if}
