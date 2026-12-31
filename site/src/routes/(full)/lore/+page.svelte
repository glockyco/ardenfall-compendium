<script lang="ts">
  import LoreList from "#lib/full/LoreList.svelte";

  const { data } = $props();
</script>

<LoreList {data} />
