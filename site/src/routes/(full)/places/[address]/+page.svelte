<script lang="ts">
  import PlacePage from "#lib/full/PlacePage.svelte";

  const { data } = $props();
</script>

<!-- Another place gets a new page, which must not keep the row picked here. -->
{#key data.address}<PlacePage {data} />{/key}
