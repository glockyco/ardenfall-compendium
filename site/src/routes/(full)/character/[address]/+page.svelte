<script lang="ts">
  import StatPage from "#lib/full/character/StatPage.svelte";

  const { data } = $props();
</script>

{#key data.stat.address}<StatPage {data} />{/key}
