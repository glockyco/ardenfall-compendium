<script lang="ts">
  import ItemPage from "#lib/full/ItemPage.svelte";

  const { data } = $props();
</script>

<ItemPage {data} />
