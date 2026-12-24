<script lang="ts">
  import ItemPage from "#lib/full/ItemPage.svelte";

  const { data } = $props();
</script>

<!-- A link to another item gives a new page, which must not keep the version picked here. -->
{#key data.item.address}<ItemPage {data} />{/key}
