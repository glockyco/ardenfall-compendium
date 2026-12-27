<script lang="ts">
  import StatPage from "#lib/full/character/StatPage.svelte";

  const { data } = $props();
</script>

<StatPage {data} />
