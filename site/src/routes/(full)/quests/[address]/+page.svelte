<script lang="ts">
  import QuestPage from "#lib/full/QuestPage.svelte";

  const { data } = $props();
</script>

{#key data.address}<QuestPage {data} />{/key}
