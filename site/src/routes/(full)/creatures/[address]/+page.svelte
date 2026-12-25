<script lang="ts">
  import CreaturePage from "#lib/full/CreaturePage.svelte";

  const { data } = $props();
</script>

{#key data.address}<CreaturePage {data} />{/key}
