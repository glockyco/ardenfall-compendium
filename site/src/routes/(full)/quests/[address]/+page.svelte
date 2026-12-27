<script lang="ts">
  import QuestGuidePage from "#lib/full/QuestGuidePage.svelte";
  import QuestPage from "#lib/full/QuestPage.svelte";

  const { data } = $props();
</script>

{#if data.guide}<QuestGuidePage {data} guide={data.guide} />{:else}<QuestPage {data} />{/if}
