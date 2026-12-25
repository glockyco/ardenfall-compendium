<script lang="ts">
  import PersonPage from "#lib/full/PersonPage.svelte";

  const { data } = $props();
</script>

{#key data.address}<PersonPage {data} />{/key}
