<script lang="ts">
  import PersonPage from "#lib/full/PersonPage.svelte";
  import TalkFolds from "#lib/full/TalkFolds.svelte";

  const { data } = $props();
</script>

{#snippet dialogue()}
  {#if data.talk}<TalkFolds talk={data.talk} />{/if}
{/snippet}
<PersonPage {data} dialogue={data.talk ? dialogue : undefined} />
